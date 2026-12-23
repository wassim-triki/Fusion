using EY.HRPlatform.CoreHR.Tests.TestSupport;
using System.Security.Claims;
using EY.HRPlatform.CoreHR.Controllers;
using EY.HRPlatform.CoreHR.Domain.Entities;
using EY.HRPlatform.CoreHR.Domain.Enums;
using EY.HRPlatform.CoreHR.Exceptions;
using EY.HRPlatform.CoreHR.Features.Employees.Services;
using EY.HRPlatform.CoreHR.Features.Organization;
using EY.HRPlatform.CoreHR.Features.People;
using EY.HRPlatform.CoreHR.Features.People.Changes;
using EY.HRPlatform.CoreHR.Features.Security;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Dtos;
using EY.HRPlatform.CoreHR.Features.TenantSettings.Services;
using EY.HRPlatform.CoreHR.Infrastructure.Persistence;
using EY.HRPlatform.CoreHR.Infrastructure.Photos;
using EY.HRPlatform.CoreHR.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Api;
using EY.HRPlatform.SharedKernel.Auth;
using MediatR;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using SkiaSharp;

namespace EY.HRPlatform.CoreHR.Tests.Features.People;

/// <summary>
/// B-127/B-129: the Personal tab, photos and job history. Amira leads; Mariam reports to her and manages Nour;
/// Karim also reports to Amira and manages Sami. Bob works in another tenant.
/// </summary>
public sealed class PeopleProfileTabsTests : IDisposable
{
    private static readonly Guid TenantA = Guid.NewGuid();
    private static readonly Guid TenantB = Guid.NewGuid();
    private static readonly DateTime Today = DateTime.UtcNow.Date;

    private readonly string _photoRoot = Path.Combine(Path.GetTempPath(), $"fusion-photos-{Guid.NewGuid():N}");
    private readonly string _db = Guid.NewGuid().ToString();
    private readonly EmployeeAvatars _avatars = new();
    private Guid _amira, _mariam, _nour, _karim, _sami, _bob;
    private string _nourKey = "", _samiKey = "", _bobKey = "", _mariamKey = "";

    public void Dispose()
    {
        _avatars.Dispose();
        if (Directory.Exists(_photoRoot))
            Directory.Delete(_photoRoot, recursive: true);
    }

    private async Task SeedAsync()
    {
        await using var seed = TestDbContextFactory.CreateWithoutTenant(_db);
        var unit = OrgUnit.Create(TenantA, "OPS", "Operations", "Department", null);
        var unitB = OrgUnit.Create(TenantB, "OPS", "Operations", "Department", null);
        seed.OrgUnits.AddRange(unit, unitB);

        (Guid Id, Guid Assignment, string Key) Person(Guid tenant, Guid unitId, string first, string title, Guid? managerId = null, Guid? managerAssignment = null)
        {
            var employee = Employee.Create(tenant, first, "Test", $"{first.ToLowerInvariant()}.{tenant:N}@example.test",
                employeeNumber: $"E-{Guid.NewGuid():N}"[..12], phone: "+216 20 000 000");
            var employment = Employment.Start(tenant, employee.Id, Today.AddYears(-3), null, WorkforceSourceType.Manual);
            var assignment = WorkAssignment.Create(tenant, employment.Id, employee.Id, unitId, TestCatalog.Job(tenant, title), TestCatalog.Place(tenant, "Tunis"), true,
                Today.AddYears(-3), null, WorkforceSourceType.Manual);
            seed.Employees.Add(employee);
            seed.Employments.Add(employment);
            seed.WorkAssignments.Add(assignment);
            if (managerId is { } manager)
                seed.ManagerRelationships.Add(ManagerRelationship.Create(tenant, employee.Id, manager, assignment.Id,
                    managerAssignment!.Value, ReportingRelationshipType.PrimaryManager, Today.AddYears(-3), WorkforceSourceType.Manual));
            return (employee.Id, assignment.Id, employee.StableEmployeeKey);
        }

        var amira = Person(TenantA, unit.Id, "Amira", "CEO");
        var mariam = Person(TenantA, unit.Id, "Mariam", "VP", amira.Id, amira.Assignment);
        var nour = Person(TenantA, unit.Id, "Nour", "Analyst", mariam.Id, mariam.Assignment);
        var karim = Person(TenantA, unit.Id, "Karim", "VP", amira.Id, amira.Assignment);
        var sami = Person(TenantA, unit.Id, "Sami", "Analyst", karim.Id, karim.Assignment);
        var bob = Person(TenantB, unitB.Id, "Bob", "Clerk");
        await seed.SaveChangesAsync();

        (_amira, _mariam, _nour, _karim, _sami, _bob) = (amira.Id, mariam.Id, nour.Id, karim.Id, sami.Id, bob.Id);
        (_nourKey, _samiKey, _bobKey, _mariamKey) = (nour.Key, sami.Key, bob.Key, mariam.Key);
    }

    private CoreHRDbContext Db(Guid tenant) => TestDbContextFactory.Create(TestTenantContext.WithTenant(tenant), _db);

    private static PeopleViewer Colleague(Guid id) => new(id, ManagesPeople: false, ViewsTenant: false, ManagesTeam: false, UpdatesSelf: true);
    private static PeopleViewer Manager(Guid id) => new(id, ManagesPeople: false, ViewsTenant: false, ManagesTeam: true, UpdatesSelf: true, PersonalGrant.Team);
    private static PeopleViewer TenantReader(Guid id) => new(id, ManagesPeople: false, ViewsTenant: true, ManagesTeam: true, UpdatesSelf: true, PersonalGrant.Everyone);
    private static PeopleViewer PeopleAdmin(Guid id) => new(id, ManagesPeople: true, ViewsTenant: true, ManagesTeam: true, UpdatesSelf: true, PersonalGrant.Change);
    /// <summary>Sees and changes everyone's jobs, nobody's personal details (B-214).</summary>
    private static PeopleViewer JobsOnly(Guid id) => new(id, ManagesPeople: true, ViewsTenant: true, ManagesTeam: true, UpdatesSelf: true);
    /// <summary>Changes personal details and holds no Jobs key beyond their own.</summary>
    private static PeopleViewer PersonalOnly(Guid id) => new(id, ManagesPeople: false, ViewsTenant: false, ManagesTeam: false, UpdatesSelf: true, PersonalGrant.Change);

    private Task<EY.HRPlatform.SharedKernel.Results.Result<PeoplePersonalDto>> ReadAsync(string key, PeopleViewer viewer, Guid? tenant = null)
        => new PeoplePersonalQueryHandler(Db(tenant ?? TenantA)).Handle(new PeoplePersonalQuery(key, viewer), default);

    private async Task<EY.HRPlatform.SharedKernel.Results.Result<PeoplePersonalDto>> UpdateAsync(
        string key, PeopleViewer viewer, UpdatePersonalRequest body, Guid? tenant = null, uint? version = null,
        SelfServiceSettings? selfService = null)
    {
        var db = Db(tenant ?? TenantA);
        var current = await new PeoplePersonalQueryHandler(db).Handle(new PeoplePersonalQuery(key, PeopleAdmin(Guid.Empty)), default);
        var settings = new Mock<ITenantSettingsReadService>();
        settings.Setup(item => item.GetCurrentAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(new TenantSettingsDto { SelfService = selfService ?? new SelfServiceSettings() });
        return await new UpdatePeoplePersonalCommandHandler(db, TestTenantContext.WithTenant(tenant ?? TenantA), settings.Object)
            .Handle(new UpdatePeoplePersonalCommand(key, viewer, version ?? (current.IsSuccess ? current.Value.Version : 0), body, "test|Tester"), default);
    }

    private static UpdatePersonalRequest Body(int contacts = 1, DateOnly? born = null, string? email = "nour@example.test") => new(
        "Nouri",
        "+216 98 765 432",
        email,
        new PeopleHomeAddressDto("12 Rue de Marseille", "Tunis", "1000", "Tunisia"),
        born ?? new DateOnly(1994, 5, 12),
        Enumerable.Range(1, contacts).Select(i => new PeopleEmergencyContactDto($"Contact {i}", "Sister", $"+216 22 000 00{i}")).ToList());

    // --- Personal tab: who sees what ------------------------------------------------------------------

    [Fact]
    public async Task Each_viewer_sees_the_personal_fields_their_level_allows()
    {
        await SeedAsync();
        Assert.True((await UpdateAsync(_nourKey, PeopleAdmin(_amira), Body())).IsSuccess);

        var self = (await ReadAsync(_nourKey, Colleague(_nour))).Value;
        Assert.Equal(PersonalAccess.Full, self.Access);
        Assert.True(self.CanEdit);
        Assert.Equal("nour@example.test", self.PersonalEmail);
        Assert.Equal("Tunis", self.HomeAddress!.City);
        Assert.Equal(new DateOnly(1994, 5, 12), self.DateOfBirth);
        Assert.Single(self.EmergencyContacts!);

        var admin = (await ReadAsync(_nourKey, PeopleAdmin(_karim))).Value;
        Assert.Equal(PersonalAccess.Full, admin.Access);
        Assert.True(admin.CanEdit);

        // Her branch manager, and a manager above in the same branch, see the mobile only.
        foreach (var manager in new[] { _mariam, _amira })
        {
            var view = (await ReadAsync(_nourKey, Manager(manager))).Value;
            Assert.Equal(PersonalAccess.Contact, view.Access);
            Assert.False(view.CanEdit);
            Assert.Equal("+216 98 765 432", view.Mobile);
            Assert.Null(view.PersonalEmail);
            Assert.Null(view.HomeAddress);
            Assert.Null(view.DateOfBirth);
            Assert.Null(view.EmergencyContacts);
        }

        Assert.Equal(PersonalAccess.Contact, (await ReadAsync(_nourKey, TenantReader(_sami))).Value.Access);

        // Another branch's manager and a colleague get the preferred name only.
        foreach (var viewer in new[] { Manager(_karim), Colleague(_sami) })
        {
            var view = (await ReadAsync(_nourKey, viewer)).Value;
            Assert.Equal(PersonalAccess.Directory, view.Access);
            Assert.Equal("Nouri", view.PreferredName);
            Assert.Null(view.Mobile);
            Assert.Null(view.PersonalEmail);
            Assert.Null(view.HomeAddress);
            Assert.Null(view.DateOfBirth);
            Assert.Null(view.EmergencyContacts);
        }
    }

    [Fact]
    public async Task Personal_details_follow_their_own_keys_not_the_jobs_keys()
    {
        await SeedAsync();
        Assert.True((await UpdateAsync(_nourKey, PeopleAdmin(_amira), Body())).IsSuccess);

        // A role over everyone's jobs, without Personal details, reads the preferred name only and changes nothing.
        var jobs = (await ReadAsync(_nourKey, JobsOnly(_karim))).Value;
        Assert.Equal(PersonalAccess.Directory, jobs.Access);
        Assert.False(jobs.CanEdit);
        Assert.Null(jobs.Mobile);
        Assert.Null(jobs.HomeAddress);
        Assert.Equal(PeopleAccess.ForbiddenCode, (await UpdateAsync(_nourKey, JobsOnly(_karim), Body(email: "x@example.test"))).Error.Code);
        Assert.Equal(PeopleAccess.ForbiddenCode, (await UploadAsync(_nourKey, JobsOnly(_karim), Png())).Error.Code);
        Assert.True((await HistoryAsync(_nourKey, JobsOnly(_karim))).IsSuccess);

        // Personal details for a team reach only that branch, even with every job in view.
        var teamPersonalOnly = new PeopleViewer(_karim, false, ViewsTenant: true, ManagesTeam: true, UpdatesSelf: true, PersonalGrant.Team);
        Assert.Equal(PersonalAccess.Directory, (await ReadAsync(_nourKey, teamPersonalOnly)).Value.Access);
        Assert.Equal(PersonalAccess.Contact, (await ReadAsync(_samiKey, teamPersonalOnly)).Value.Access);

        // A Personal-details role reads and changes everything there, without the Jobs keys, and not job history.
        var personal = (await ReadAsync(_nourKey, PersonalOnly(_sami))).Value;
        Assert.Equal(PersonalAccess.Full, personal.Access);
        Assert.True(personal.CanEdit);
        Assert.True((await UpdateAsync(_nourKey, PersonalOnly(_sami), Body(email: "nour.b@example.test"))).IsSuccess);
        Assert.Equal(PeopleAccess.ForbiddenCode, (await HistoryAsync(_nourKey, PersonalOnly(_sami))).Error.Code);

        // And never across tenants.
        Assert.True((await ReadAsync(_bobKey, PersonalOnly(_sami))).IsFailure);
        Assert.True((await UpdateAsync(_bobKey, PersonalOnly(_sami), Body())).IsFailure);
    }

    [Fact]
    public async Task Another_tenants_person_is_not_found()
    {
        await SeedAsync();
        Assert.Equal("Employee.NotFound", (await ReadAsync(_bobKey, PeopleAdmin(_amira))).Error.Code);
        Assert.Equal("Employee.NotFound", (await UpdateAsync(_bobKey, PeopleAdmin(_amira), Body())).Error.Code);
        Assert.Equal("Employee.NotFound", (await UploadAsync(_bobKey, PeopleAdmin(_amira), Png())).Error.Code);
        Assert.Equal("Employee.NotFound", (await HistoryAsync(_bobKey, PeopleAdmin(_amira))).Error.Code);
    }

    // --- Personal tab: who changes it -------------------------------------------------------------------

    [Fact]
    public async Task A_person_changes_their_own_details_at_once_and_it_lands_in_history()
    {
        await SeedAsync();
        // Her date of birth is HR's to change (D-16); everything else is hers.
        Assert.Equal(PeopleAccess.ForbiddenCode, (await UpdateAsync(_nourKey, Colleague(_nour), Body(contacts: 3))).Error.Code);
        var result = await UpdateAsync(_nourKey, Colleague(_nour), Body(contacts: 3) with { DateOfBirth = null });
        Assert.True(result.IsSuccess);
        Assert.Equal(3, result.Value.EmergencyContacts!.Count);

        await using var db = Db(TenantA);
        var entry = Assert.Single(db.WorkforceAuditEntries, item => item.Action == WorkforceAuditAction.PersonalDetailsUpdated);
        Assert.Equal(_nour, entry.EntityId);
        Assert.Equal("Preferred name, Mobile, Personal email, Home address, Emergency contacts", entry.ChangeDetails);

        var timeline = await new PeopleTimelineComposer(db).ComposeAsync(_nour, _nourKey, default);
        var personal = Assert.Single(timeline.Timeline, item => item.Kind == PeopleChangeKind.PersonalDetails);
        Assert.Equal("Updated contact details", personal.Title);
        Assert.Contains(personal.Fields, field => field.Label == "Mobile" && field.From is null && field.To is null);

        // Saving the same values again changes nothing and writes no history.
        Assert.True((await UpdateAsync(_nourKey, Colleague(_nour), Body(contacts: 3) with { DateOfBirth = null })).IsSuccess);
        await using var after = Db(TenantA);
        Assert.Single(after.WorkforceAuditEntries, item => item.Action == WorkforceAuditAction.PersonalDetailsUpdated);
    }

    [Fact]
    public async Task Nobody_else_but_a_people_admin_changes_someones_details()
    {
        await SeedAsync();
        foreach (var viewer in new[] { Colleague(_sami), Manager(_mariam), Manager(_karim), TenantReader(_amira) })
            Assert.Equal(PeopleAccess.ForbiddenCode, (await UpdateAsync(_nourKey, viewer, Body())).Error.Code);

        // Without the self-update permission, not even their own.
        var selfWithoutUpdate = Colleague(_nour) with { UpdatesSelf = false };
        Assert.Equal(PeopleAccess.ForbiddenCode, (await UpdateAsync(_nourKey, selfWithoutUpdate, Body())).Error.Code);

        Assert.True((await UpdateAsync(_nourKey, PeopleAdmin(_amira), Body())).IsSuccess);
    }

    // --- Photos -----------------------------------------------------------------------------------------

    private static byte[] Png(int size = 64)
    {
        var bytes = new byte[size];
        new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }.CopyTo(bytes, 0);
        return bytes;
    }

    private static byte[] Webp()
    {
        var bytes = new byte[32];
        "RIFF"u8.CopyTo(bytes);
        "WEBP"u8.CopyTo(bytes.AsSpan(8));
        return bytes;
    }

    private IEmployeePhotoStore Store(Guid tenant) => new LocalEmployeePhotoStore(TestTenantContext.WithTenant(tenant), _photoRoot);

    private Task<EY.HRPlatform.SharedKernel.Results.Result<EmployeePhotoDto>> UploadAsync(
        string key, PeopleViewer viewer, byte[] bytes, string fileName = "me.png", Guid? tenant = null)
    {
        var t = tenant ?? TenantA;
        var file = new FormFile(new MemoryStream(bytes), 0, bytes.Length, "file", fileName);
        return new UploadEmployeePhotoHandler(Db(t), TestTenantContext.WithTenant(t), Store(t), NullLogger<UploadEmployeePhotoHandler>.Instance)
            .Handle(new UploadEmployeePhotoCommand(key, viewer, file, "test|Tester"), default);
    }

    private Task<EY.HRPlatform.SharedKernel.Results.Result<EmployeePhotoDto>> RemoveAsync(string key, PeopleViewer viewer)
        => new RemoveEmployeePhotoHandler(Db(TenantA), TestTenantContext.WithTenant(TenantA), Store(TenantA), NullLogger<RemoveEmployeePhotoHandler>.Instance)
            .Handle(new RemoveEmployeePhotoCommand(key, viewer, "test|Tester"), default);

    [Fact]
    public async Task A_person_sets_and_replaces_their_photo_and_every_card_carries_its_address()
    {
        await SeedAsync();
        var first = await UploadAsync(_nourKey, Colleague(_nour), Png());
        Assert.True(first.IsSuccess);
        Assert.StartsWith($"/corehr/employees/people/{_nourKey}/photo?v=", first.Value.PhotoUrl);

        var second = await UploadAsync(_nourKey, Colleague(_nour), Webp(), "me.webp");
        Assert.NotEqual(first.Value.PhotoUrl, second.Value.PhotoUrl);

        var stored = await new EmployeePhotoQueryHandler(Db(TenantA)).Handle(new EmployeePhotoQuery(_nourKey), default);
        Assert.Equal("image/webp", stored.Value.ContentType);
        Assert.EndsWith(stored.Value.Version, second.Value.PhotoUrl);
        await using (var stream = await Store(TenantA).OpenAsync(stored.Value.StorageKey, default))
            Assert.NotNull(stream);
        // The replaced file is gone; only the current one is on disk.
        Assert.Single(Directory.GetFiles(Path.Combine(_photoRoot, $"{TenantA:N}")));

        var card = await new MyCardQueryHandler(Db(TenantA), new EY.HRPlatform.CoreHR.Features.Workforce.Services.WorkforceCanonicalResolver(Db(TenantA)))
            .Handle(new MyCardQuery(_nour, DateTime.UtcNow), default);
        Assert.Equal(second.Value.PhotoUrl, card.Value.PhotoUrl);
        var people = await new PeopleQueryHandler(Db(TenantA), TestTenantContext.WithTenant(TenantA))
            .Handle(new PeopleQuery(null, null, null, PeopleOrganizationScope.Subtree, PeopleSortField.Name, PeopleSortDirection.Asc, 1, 25, null), default);
        Assert.Equal(second.Value.PhotoUrl, people.Value.Items.Single(item => item.EmployeeKey == _nourKey).PhotoUrl);
        Assert.Null(people.Value.Items.Single(item => item.EmployeeKey == _samiKey).PhotoUrl);
    }

    [Fact]
    public async Task Only_the_person_or_a_people_admin_changes_a_photo()
    {
        await SeedAsync();
        foreach (var viewer in new[] { Colleague(_sami), Manager(_mariam), TenantReader(_karim) })
        {
            Assert.Equal(PeopleAccess.ForbiddenCode, (await UploadAsync(_nourKey, viewer, Png())).Error.Code);
            Assert.Equal(PeopleAccess.ForbiddenCode, (await RemoveAsync(_nourKey, viewer)).Error.Code);
        }
        Assert.False(Directory.Exists(_photoRoot));

        Assert.True((await UploadAsync(_nourKey, PeopleAdmin(_amira), Png())).IsSuccess);
        Assert.True((await RemoveAsync(_nourKey, PeopleAdmin(_amira))).IsSuccess);
        Assert.Empty(Directory.GetFiles(Path.Combine(_photoRoot, $"{TenantA:N}")));
        Assert.True((await new EmployeePhotoQueryHandler(Db(TenantA)).Handle(new EmployeePhotoQuery(_nourKey), default)).IsFailure);
    }

    [Fact]
    public async Task The_store_refuses_keys_outside_the_tenant()
    {
        var store = Store(TenantA);
        await Assert.ThrowsAsync<ArgumentException>(() => store.DeleteAsync($"{TenantB:N}/{Guid.NewGuid():N}.png", default));
        Assert.Null(await store.OpenAsync($"{TenantA:N}/../{TenantB:N}/{Guid.NewGuid():N}.png", default));
        Assert.Null(await store.OpenAsync($"{TenantB:N}/{Guid.NewGuid():N}.png", default));
    }

    // --- Job history ------------------------------------------------------------------------------------

    private Task<EY.HRPlatform.SharedKernel.Results.Result<PeopleJobHistoryDto>> HistoryAsync(string key, PeopleViewer viewer)
        => new PeopleJobHistoryQueryHandler(Db(TenantA)).Handle(new PeopleJobHistoryQuery(key, viewer), default);

    [Fact]
    public async Task Job_history_is_for_hr_and_the_branch_manager_only()
    {
        await SeedAsync();
        Assert.True((await HistoryAsync(_nourKey, PeopleAdmin(_karim))).IsSuccess);
        Assert.True((await HistoryAsync(_nourKey, TenantReader(_karim))).IsSuccess);
        Assert.True((await HistoryAsync(_nourKey, Manager(_mariam))).IsSuccess);
        foreach (var viewer in new[] { Manager(_karim), Colleague(_sami), Colleague(_nour) })
            Assert.Equal(PeopleAccess.ForbiddenCode, (await HistoryAsync(_nourKey, viewer)).Error.Code);
    }

    // --- About: the person writes it, everyone reads it (B-180) ------------------------------------------

    private Task<EY.HRPlatform.SharedKernel.Results.Result<string?>> AboutAsync(string key, PeopleViewer viewer, string? about, Guid? tenant = null)
    {
        var t = tenant ?? TenantA;
        return new UpdatePeopleAboutCommandHandler(Db(t), TestTenantContext.WithTenant(t))
            .Handle(new UpdatePeopleAboutCommand(key, viewer, about, "test|Tester"), default);
    }

    [Fact]
    public async Task The_person_or_hr_writes_about_them_and_nobody_else()
    {
        await SeedAsync();
        Assert.Equal("I keep releases boring.", (await AboutAsync(_nourKey, Colleague(_nour), "  I keep releases boring. ")).Value);
        foreach (var viewer in new[] { Manager(_mariam), JobsOnly(_karim), TenantReader(_sami), Colleague(_sami) })
            Assert.Equal(PeopleAccess.ForbiddenCode, (await AboutAsync(_nourKey, viewer, "Not mine to say")).Error.Code);
        Assert.Equal("Employee.Validation", (await AboutAsync(_nourKey, Colleague(_nour), new string('x', 1001))).Error.Code);
        Assert.True((await AboutAsync(_nourKey, PeopleAdmin(_bob), "Elsewhere", TenantB)).IsFailure);
        Assert.True((await AboutAsync(_nourKey, PersonalOnly(_sami), "Ask me about Playwright.")).IsSuccess);

        await using var db = Db(TenantA);
        Assert.Equal("Ask me about Playwright.", db.Employees.Single(e => e.Id == _nour).About);
        Assert.Equal(2, db.WorkforceAuditEntries.Count(e => e.EntityId == _nour && e.ChangeDetails == "About"));
        // Clearing it is allowed.
        Assert.Null((await AboutAsync(_nourKey, Colleague(_nour), "   ")).Value);
    }

    // --- Documents: the person and HR (B-180) ----------------------------------------------------------

    private static byte[] Pdf() => "%PDF-1.7 fusion test"u8.ToArray();

    private Task<EY.HRPlatform.SharedKernel.Results.Result<EmployeeDocumentDto>> AddDocumentAsync(
        string key, PeopleViewer viewer, byte[] bytes, string fileName = "contract.pdf", Guid? tenant = null)
    {
        var t = tenant ?? TenantA;
        var file = new FormFile(new MemoryStream(bytes), 0, bytes.Length, "file", fileName);
        return new AddEmployeeDocumentHandler(Db(t), TestTenantContext.WithTenant(t), Store(t))
            .Handle(new AddEmployeeDocumentCommand(key, viewer, file, "Tester"), default);
    }

    private Task<EY.HRPlatform.SharedKernel.Results.Result<EmployeeDocumentsDto>> DocumentsAsync(string key, PeopleViewer viewer, Guid? tenant = null)
        => new EmployeeDocumentsQueryHandler(Db(tenant ?? TenantA)).Handle(new EmployeeDocumentsQuery(key, viewer), default);

    private Task<EY.HRPlatform.SharedKernel.Results.Result> RemoveDocumentAsync(string key, Guid id, PeopleViewer viewer, Guid? tenant = null)
    {
        var t = tenant ?? TenantA;
        return new RemoveEmployeeDocumentHandler(Db(t), Store(t), NullLogger<RemoveEmployeeDocumentHandler>.Instance)
            .Handle(new RemoveEmployeeDocumentCommand(key, id, viewer), default);
    }

    [Fact]
    public async Task Documents_are_for_the_person_and_hr_and_never_cross_tenants()
    {
        await SeedAsync();
        var mine = await AddDocumentAsync(_nourKey, Colleague(_nour), Pdf(), "diploma.pdf");
        Assert.True(mine.IsSuccess);
        Assert.Equal("application/pdf", mine.Value.ContentType);
        Assert.True(mine.Value.CanRemove);
        var hrs = await AddDocumentAsync(_nourKey, PeopleAdmin(_amira), Png(), "contract.png");
        Assert.True(hrs.IsSuccess);

        var own = (await DocumentsAsync(_nourKey, Colleague(_nour))).Value;
        Assert.Equal(2, own.Documents.Count);
        Assert.True(own.CanAdd);
        // The person removes what they added, not what HR added.
        Assert.False(own.Documents.Single(d => d.Id == hrs.Value.Id).CanRemove);
        Assert.Equal(PeopleAccess.ForbiddenCode, (await RemoveDocumentAsync(_nourKey, hrs.Value.Id, Colleague(_nour))).Error.Code);

        // Her manager, a jobs-only role, a team-personal reader and a colleague neither see nor add.
        foreach (var viewer in new[] { Manager(_mariam), JobsOnly(_karim), TenantReader(_sami), Colleague(_sami) })
        {
            Assert.Equal(PeopleAccess.ForbiddenCode, (await DocumentsAsync(_nourKey, viewer)).Error.Code);
            Assert.Equal(PeopleAccess.ForbiddenCode, (await AddDocumentAsync(_nourKey, viewer, Pdf())).Error.Code);
            Assert.Equal(PeopleAccess.ForbiddenCode, (await RemoveDocumentAsync(_nourKey, mine.Value.Id, viewer)).Error.Code);
        }

        // Another tenant can't reach the person or the document, even as HR.
        Assert.True((await DocumentsAsync(_nourKey, PeopleAdmin(_bob), TenantB)).IsFailure);
        Assert.True((await RemoveDocumentAsync(_nourKey, mine.Value.Id, PeopleAdmin(_bob), TenantB)).IsFailure);
        Assert.True((await new EmployeeDocumentFileQueryHandler(Db(TenantB))
            .Handle(new EmployeeDocumentFileQuery(_nourKey, mine.Value.Id, PeopleAdmin(_bob)), default)).IsFailure);
        // A document id from someone else's record doesn't open through this person.
        Assert.True((await new EmployeeDocumentFileQueryHandler(Db(TenantA))
            .Handle(new EmployeeDocumentFileQuery(_samiKey, mine.Value.Id, PeopleAdmin(_amira)), default)).IsFailure);

        Assert.True((await RemoveDocumentAsync(_nourKey, mine.Value.Id, Colleague(_nour))).IsSuccess);
        Assert.True((await RemoveDocumentAsync(_nourKey, hrs.Value.Id, PeopleAdmin(_amira))).IsSuccess);
        Assert.Empty((await DocumentsAsync(_nourKey, PeopleAdmin(_amira))).Value.Documents);
        Assert.Empty(Directory.GetFiles(Path.Combine(_photoRoot, $"{TenantA:N}")));
    }

    // --- Profile: the mobile follows the Personal tab ---------------------------------------------------

    [Fact]
    public async Task The_profile_shows_the_mobile_to_the_person_hr_and_their_branch_manager_only()
    {
        await SeedAsync();
        Task<string?> PhoneAsync(EmployeeReadAudience audience, Guid viewer, Guid? branchOf = null, PersonalGrant? personal = null)
        {
            var db = Db(TenantA);
            var organization = new Mock<IOrganizationService>();
            organization.Setup(o => o.GetUnitAsync(It.IsAny<Guid>(), It.IsAny<DateOnly>(), It.IsAny<CancellationToken>()))
                .ReturnsAsync(new OrganizationUnitStateDto(Guid.NewGuid(), "OPS", "Operations", Guid.NewGuid(), "Department", null, null,
                    "Operations", OrgUnitLifecycleState.Active, DateOnly.MinValue, 1));
            return new PeopleProfileQueryHandler(db, organization.Object, new WorkforceChangeReader(db))
                .Handle(new PeopleProfileQuery(_nourKey, null, audience, branchOf, viewer, personal ?? audience switch
                {
                    EmployeeReadAudience.HrAdmin => PersonalGrant.Change,
                    EmployeeReadAudience.Manager => PersonalGrant.Team,
                    _ => PersonalGrant.None,
                }), default)
                .ContinueWith(task => task.Result.Value.Identity.Phone);
        }

        Assert.NotNull(await PhoneAsync(EmployeeReadAudience.HrAdmin, _amira));
        Assert.NotNull(await PhoneAsync(EmployeeReadAudience.Manager, _mariam, _mariam));
        Assert.NotNull(await PhoneAsync(EmployeeReadAudience.Employee, _nour));
        Assert.Null(await PhoneAsync(EmployeeReadAudience.Manager, _karim, _karim));
        Assert.Null(await PhoneAsync(EmployeeReadAudience.Employee, _sami));
        // Every job in view without Personal details: no mobile (B-214).
        Assert.Null(await PhoneAsync(EmployeeReadAudience.HrAdmin, _karim, personal: PersonalGrant.None));
    }

    [Fact]
    public async Task Photo_addresses_by_id_come_only_for_the_callers_tenant_and_only_for_people_with_a_photo()
    {
        await SeedAsync();
        var nourPhoto = (await UploadAsync(_nourKey, PeopleAdmin(_amira), Png())).Value.PhotoUrl;
        var bobPhoto = await UploadAsync(_bobKey, PeopleAdmin(_bob), Png(), tenant: TenantB);
        Assert.True(bobPhoto.IsSuccess);

        var addresses = await new EmployeePhotoAddressesQueryHandler(Db(TenantA))
            .Handle(new EmployeePhotoAddressesQuery([_nour, _sami, _bob]), default);

        Assert.Equal(nourPhoto, Assert.Single(addresses, pair => pair.Key == _nour).Value);
        Assert.DoesNotContain(_sami, addresses.Keys); // no photo
        Assert.DoesNotContain(_bob, addresses.Keys);  // another tenant
        Assert.Single(addresses);
    }

    [Fact]
    public async Task Photo_addresses_need_a_profile_permission()
    {
        var sender = new Mock<ISender>();
        PeoplePhotosController Photos(ClaimsPrincipal caller) => new(sender.Object, new CoreAccessPolicyService())
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = caller } },
        };
        Assert.IsType<ForbidResult>(await Photos(Caller(Guid.NewGuid())).GetAddresses([Guid.NewGuid()], default));
        sender.VerifyNoOtherCalls();

        sender.Setup(s => s.Send(It.IsAny<EmployeePhotoAddressesQuery>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new Dictionary<Guid, string>());
        Assert.IsType<OkObjectResult>(await Photos(Caller(Guid.NewGuid(), (CorePermissions.EmployeeView, PermissionScopes.Self)))
            .GetAddresses([Guid.NewGuid()], default));
    }

    // --- Endpoints --------------------------------------------------------------------------------------

    [Fact]
    public async Task The_endpoints_need_a_profile_permission_and_pass_the_callers_own_identity()
    {
        var employeeId = Guid.NewGuid();
        var (none, noneSender) = Controller(Caller(employeeId));
        Assert.IsType<ForbidResult>(await none.GetPersonal("K", default));
        Assert.IsType<ForbidResult>(await none.UpdatePersonal("K", Body(), "\"1\"", default));
        Assert.IsType<ForbidResult>(await none.GetPhoto("K", true, default));
        Assert.IsType<ForbidResult>(await none.UploadPhoto("K", null, default));
        Assert.IsType<ForbidResult>(await none.RemovePhoto("K", default));
        Assert.IsType<ForbidResult>(await none.GetJobHistory("K", default));
        noneSender.VerifyNoOtherCalls();

        var (self, sender) = Controller(Caller(employeeId,
            (CorePermissions.EmployeeView, PermissionScopes.Self), (CorePermissions.ProfileSelfUpdate, PermissionScopes.Self)));
        var precondition = Assert.IsType<ObjectResult>(await self.UpdatePersonal("K", Body(), null, default));
        Assert.Equal(StatusCodes.Status412PreconditionFailed, precondition.StatusCode);

        sender.Setup(s => s.Send(It.IsAny<UpdatePeoplePersonalCommand>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(EY.HRPlatform.SharedKernel.Results.Result.Failure<PeoplePersonalDto>(PeopleAccess.Forbidden("No.")));
        var forbidden = Assert.IsType<ObjectResult>(await self.UpdatePersonal("K", Body(), "\"7\"", default));
        Assert.Equal(StatusCodes.Status403Forbidden, forbidden.StatusCode);
        sender.Verify(s => s.Send(
            It.Is<UpdatePeoplePersonalCommand>(c => c.ExpectedVersion == 7 && c.Viewer.EmployeeId == employeeId
                && c.Viewer.UpdatesSelf && !c.Viewer.ManagesPeople && !c.Viewer.ViewsTenant && !c.Viewer.ManagesTeam
                && c.Viewer.Personal == PersonalGrant.None),
            It.IsAny<CancellationToken>()), Times.Once);

        // The Personal keys reach the viewer from the caller's claims, apart from the Jobs keys.
        var (hr, hrSender) = Controller(Caller(employeeId,
            (CorePermissions.EmployeeView, PermissionScopes.Tenant), (CorePermissions.PersonalView, PermissionScopes.DirectReports)));
        hrSender.Setup(s => s.Send(It.IsAny<PeoplePersonalQuery>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(EY.HRPlatform.SharedKernel.Results.Result.Failure<PeoplePersonalDto>(new EY.HRPlatform.SharedKernel.Results.Error("Employee.NotFound", "No.")));
        Assert.IsType<NotFoundObjectResult>(await hr.GetPersonal("K", default));
        hrSender.Verify(s => s.Send(It.Is<PeoplePersonalQuery>(q => q.Viewer.Personal == PersonalGrant.Team && q.Viewer.ViewsTenant),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    private static ClaimsPrincipal Caller(Guid employeeId, params (string Key, string Scope)[] grants)
    {
        var claims = new List<Claim>
        {
            new(CustomClaimTypes.TenantId, Guid.NewGuid().ToString()),
            new(CustomClaimTypes.EmployeeId, employeeId.ToString()),
            new(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
        };
        claims.AddRange(grants.Select(grant => new Claim(CustomClaimTypes.CorePermission, CorePermissionClaimValue.Encode(grant.Key, grant.Scope))));
        return new ClaimsPrincipal(new ClaimsIdentity(claims, "Test"));
    }

    [Fact]
    public async Task The_small_avatar_and_original_share_profile_access_and_stay_in_the_callers_tenant()
    {
        await SeedAsync();
        using var image = new SKBitmap(240, 180);
        using var canvas = new SKCanvas(image);
        canvas.Clear(SKColors.DarkBlue);
        using var paint = new SKPaint { Color = SKColors.Gold };
        canvas.DrawCircle(120, 90, 50, paint);
        // Noise, like a real photo: a flat drawing compresses smaller as PNG than as WebP, and the original is kept then.
        var noise = new Random(7);
        for (var x = 0; x < 240; x++)
            for (var y = 0; y < 180; y++)
                image.SetPixel(x, y, new SKColor((byte)noise.Next(256), (byte)noise.Next(256), (byte)noise.Next(256)));
        using var png = image.Encode(SKEncodedImageFormat.Png, 100);
        var content = png.ToArray();
        var upload = await UploadAsync(_nourKey, PeopleAdmin(_amira), content);
        Assert.True(upload.IsSuccess);

        var viewer = Caller(_amira, (CorePermissions.EmployeeView, PermissionScopes.Self));
        PeopleProfileController Photos(Guid tenant)
        {
            var sender = new Mock<ISender>();
            sender.Setup(s => s.Send(It.IsAny<EmployeePhotoQuery>(), It.IsAny<CancellationToken>()))
                .Returns((EmployeePhotoQuery query, CancellationToken token) => new EmployeePhotoQueryHandler(Db(tenant)).Handle(query, token));
            return new PeopleProfileController(sender.Object, new CoreAccessPolicyService(), Store(tenant), _avatars)
            {
                ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = viewer } },
            };
        }

        var photos = Photos(TenantA);
        var avatar = Assert.IsType<FileContentResult>(await photos.GetPhoto(_nourKey, true, default));
        Assert.Equal("image/webp", avatar.ContentType);
        Assert.True(avatar.FileContents.Length < content.Length);
        using var decoded = SKBitmap.Decode(avatar.FileContents);
        Assert.Equal((96, 72), (decoded.Width, decoded.Height));
        Assert.Equal("private, no-cache", photos.Response.Headers.CacheControl.ToString());

        var original = Assert.IsType<FileStreamResult>(await photos.GetPhoto(_nourKey, false, default));
        await using var file = original.FileStream;
        Assert.Equal("image/png", original.ContentType);
        Assert.NotEqual(original.EntityTag, avatar.EntityTag);
        Assert.IsType<NotFoundObjectResult>(await Photos(TenantB).GetPhoto(_nourKey, true, default));
    }

    [Fact]
    public async Task The_avatar_batch_returns_each_persons_photo_only_in_the_callers_tenant()
    {
        await SeedAsync();
        var landscape = Photo(240, 180);
        var portrait = Photo(180, 240);
        Assert.True((await UploadAsync(_nourKey, PeopleAdmin(_amira), landscape)).IsSuccess);
        Assert.True((await UploadAsync(_mariamKey, PeopleAdmin(_amira), portrait)).IsSuccess);
        Assert.True((await UploadAsync(_bobKey, PeopleAdmin(_bob), landscape, tenant: TenantB)).IsSuccess);

        string[] keys = [$"  {_nourKey.ToLowerInvariant()}  ", _nourKey, _mariamKey, _samiKey, _bobKey];
        var photos = Photos(TenantA, _amira);
        var batch = await GetBatchAsync(photos);
        Assert.Equal(2, batch.Count);
        AssertAvatar(batch[_nourKey], 96, 72);
        AssertAvatar(batch[_mariamKey], 72, 96);
        Assert.DoesNotContain(_samiKey, batch.Keys);
        Assert.DoesNotContain(_bobKey, batch.Keys);
        Assert.Equal("private, no-store", photos.Response.Headers.CacheControl.ToString());
        Assert.Equal(new[] { "Authorization", "X-Tenant-Id" }, photos.Response.Headers.GetCommaSeparatedValues("Vary"));

        var otherBatch = await GetBatchAsync(Photos(TenantB, _bob));
        var bob = Assert.Single(otherBatch);
        Assert.Equal(_bobKey, bob.Key);
        AssertAvatar(bob.Value, 96, 72);

        PeoplePhotosController Photos(Guid tenant, Guid employee)
        {
            var sender = new Mock<ISender>();
            sender.Setup(s => s.Send(It.IsAny<EmployeeAvatarsQuery>(), It.IsAny<CancellationToken>()))
                .Returns(async (EmployeeAvatarsQuery query, CancellationToken token) =>
                {
                    await using var db = Db(tenant);
                    return await new EmployeeAvatarsQueryHandler(db, Store(tenant), _avatars,
                        NullLogger<EmployeeAvatarsQueryHandler>.Instance).Handle(query, token);
                });
            return new PeoplePhotosController(sender.Object, new CoreAccessPolicyService())
            {
                ControllerContext = new ControllerContext
                {
                    HttpContext = new DefaultHttpContext
                    {
                        User = Caller(employee, (CorePermissions.EmployeeView, PermissionScopes.Self)),
                    },
                },
            };
        }

        async Task<IReadOnlyDictionary<string, EmployeeAvatarDto>> GetBatchAsync(PeoplePhotosController controller)
        {
            var ok = Assert.IsType<OkObjectResult>(await controller.GetAvatars(keys, default));
            return Assert.IsType<ApiResponse<IReadOnlyDictionary<string, EmployeeAvatarDto>>>(ok.Value).Data!;
        }

        static void AssertAvatar(EmployeeAvatarDto avatar, int width, int height)
        {
            Assert.Equal("image/webp", avatar.ContentType);
            Assert.NotNull(avatar.Data);
            using var decoded = SKBitmap.Decode(avatar.Data);
            Assert.Equal((width, height), (decoded.Width, decoded.Height));
        }

        static byte[] Photo(int width, int height)
        {
            using var bitmap = new SKBitmap(width, height);
            var noise = new Random(7);
            for (var x = 0; x < width; x++)
                for (var y = 0; y < height; y++)
                    bitmap.SetPixel(x, y, new SKColor((byte)noise.Next(256), (byte)noise.Next(256), (byte)noise.Next(256)));
            using var png = bitmap.Encode(SKEncodedImageFormat.Png, 100);
            return png.ToArray();
        }
    }

    [Fact]
    public async Task The_avatar_batch_needs_a_profile_permission_before_sending_the_query()
    {
        var sender = new Mock<ISender>(MockBehavior.Strict);
        var photos = new PeoplePhotosController(sender.Object, new CoreAccessPolicyService())
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext { User = Caller(Guid.NewGuid()) },
            },
        };

        Assert.IsType<ForbidResult>(await photos.GetAvatars(["E-NOUR"], default));
        sender.VerifyNoOtherCalls();
    }

    private (PeopleProfileController Controller, Mock<ISender> Sender) Controller(ClaimsPrincipal caller)
    {
        var sender = new Mock<ISender>();
        return (new PeopleProfileController(sender.Object, new CoreAccessPolicyService(), new UnconfiguredEmployeePhotoStore(), _avatars)
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = caller } },
        }, sender);
    }

    [Fact]
    public void Who_sees_personal_details_is_read_from_the_roles()
    {
        var audience = PersonalAudienceDirectory.Compose([
            new PermissionRole("Administrators", CorePermissions.PersonalManage, PermissionScopes.Tenant, true),
            new PermissionRole("Administrators", CorePermissions.PersonalView, PermissionScopes.Tenant, true),
            new PermissionRole("HR", CorePermissions.PersonalManage, PermissionScopes.Tenant, false),
            new PermissionRole("HR", CorePermissions.PersonalView, PermissionScopes.Tenant, false),
            new PermissionRole("Managers", CorePermissions.PersonalView, PermissionScopes.DirectReports, false),
            new PermissionRole("Payroll", CorePermissions.PersonalView, PermissionScopes.Tenant, false),
        ]);
        Assert.Equal(["HR", "Payroll"], audience.Contact);
        Assert.True(audience.ContactTeam);
        Assert.Equal(["HR"], audience.Full);

        var onlyAdministrators = PersonalAudienceDirectory.Compose([
            new PermissionRole("Administrators", CorePermissions.PersonalManage, PermissionScopes.Tenant, true),
        ]);
        Assert.Equal(["Administrators"], onlyAdministrators.Full);
        Assert.False(onlyAdministrators.ContactTeam);
    }

    [Fact]
    public async Task The_companys_self_service_settings_bind_the_person_but_not_hr()
    {
        await SeedAsync();
        var locked = new SelfServiceSettings(CanEditPreferredName: false, CanEditPhone: false);
        var name = await UpdateAsync(_nourKey, Colleague(_nour), Body(), selfService: locked with { CanEditPhone = true });
        Assert.Equal("Your company doesn't let you change your preferred name.", name.Error.Message);
        var mobile = await UpdateAsync(_nourKey, Colleague(_nour), Body(), selfService: locked with { CanEditPreferredName = true });
        Assert.Equal("Your company doesn't let you change your mobile.", mobile.Error.Message);

        // Leaving the locked fields as they are, the rest still saves.
        var rest = Body() with { PreferredName = null, Mobile = " +216 20 000 000 ", DateOfBirth = null };
        Assert.True((await UpdateAsync(_nourKey, Colleague(_nour), rest, selfService: locked)).IsSuccess);

        Assert.True((await UpdateAsync(_nourKey, PeopleAdmin(_amira), Body(), selfService: locked)).IsSuccess);
    }
}
