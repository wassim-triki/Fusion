using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using EY.HRPlatform.Performance.Infrastructure.Core;
using EY.HRPlatform.Performance.Tests.TestHelpers;
using EY.HRPlatform.SharedKernel.Auth;
using static EY.HRPlatform.Performance.Tests.TestHelpers.ReviewWorld;

namespace EY.HRPlatform.Performance.Tests;

/// <summary>
/// Competencies by job (D-41, D-94): expectations per Core HR job family and level, written, drafted from the jobs or
/// read from the company's own file, and read in a review at the person's level with the next level's.
/// </summary>
public sealed class CompetencyExpectationsTests
{
    private static readonly JobCatalogueValue Engineering = new(Guid.NewGuid(), "Engineering", 1);
    private static readonly JobCatalogueValue Consulting = new(Guid.NewGuid(), "Consulting", 2);
    private static readonly JobCatalogueValue Junior = new(Guid.NewGuid(), "Junior", 1);
    private static readonly JobCatalogueValue Mid = new(Guid.NewGuid(), "Mid-level", 2);
    private static readonly JobCatalogueValue Senior = new(Guid.NewGuid(), "Senior", 3);
    private static readonly JobCatalogueValue Director = new(Guid.NewGuid(), "Director", 6);

    private const string Path = "/api/performance/settings/competencies";

    private static async Task<(ReviewWorld World, Guid Ownership, Guid Craft)> SetUpAsync()
    {
        var world = await CreateAsync();
        world.Factory.Core.Catalogue = new JobCatalogue([Engineering, Consulting], [Junior, Mid, Senior, Director],
        [
            new(Engineering.Id, Junior.Id, "Software Engineer I"), new(Engineering.Id, Mid.Id, "Software Engineer II"),
            new(Engineering.Id, Senior.Id, "Senior Engineer"), new(Consulting.Id, Senior.Id, "Senior Consultant"),
        ]);
        Place(world, world.Aicha, Engineering, Mid);
        Place(world, world.Fares, Engineering, Mid);
        Place(world, world.Tarek, Engineering, Senior);
        var ownership = await CreateCompetencyAsync(world, "Ownership");
        var craft = await CreateCompetencyAsync(world, "Craft");
        return (world, ownership, craft);
    }

    private static void Place(ReviewWorld world, WorkforceSnapshot person, JobCatalogueValue family, JobCatalogueValue level)
    {
        var placed = person with { JobFamilyId = family.Id, LevelId = level.Id };
        var core = world.Factory.Core;
        core.AllActive[core.AllActive.FindIndex(item => item.EmployeeId == person.EmployeeId)] = placed;
        core.ById[person.EmployeeId] = placed;
    }

    private static async Task<Guid> CreateCompetencyAsync(ReviewWorld world, string name)
        => (await Data(await world.Admin.PostAsJsonAsync(Path, new { name })))
            .GetProperty("id").GetGuid();

    private static object Cell(Guid competency, JobCatalogueValue level, string? text, string source = "Written")
        => new { competencyId = competency, levelId = level.Id, text, source };

    [Fact]
    public async Task A_settings_viewer_reads_the_grid_but_writes_drafts_and_files_need_settings_manage()
    {
        var (world, ownership, _) = await SetUpAsync();
        await using var _w = world;
        using var viewer = world.Factory.CreateAuthenticatedClient(permissions:
            [new(PerformancePermissions.CycleView, PermissionScopes.Tenant), new(PerformancePermissions.SettingsView, PermissionScopes.Tenant)]);
        using var employee = world.As(world.Aicha);

        using var read = await viewer.GetAsync($"{Path}/by-job");
        Assert.Equal(HttpStatusCode.OK, read.StatusCode);
        using var employeeRead = await employee.GetAsync($"{Path}/by-job");
        Assert.Equal(HttpStatusCode.Forbidden, employeeRead.StatusCode);

        foreach (var client in new[] { viewer, employee })
        {
            using var write = await client.PutAsJsonAsync($"{Path}/expectations", new { familyId = Engineering.Id, cells = new[] { Cell(ownership, Mid, "x") } });
            Assert.Equal(HttpStatusCode.Forbidden, write.StatusCode);
            using var draft = await client.PostAsJsonAsync($"{Path}/expectations/draft", new { familyId = Engineering.Id });
            Assert.Equal(HttpStatusCode.Forbidden, draft.StatusCode);
            using var file = await client.PostAsync($"{Path}/expectations/read", FileForm(Engineering.Id, "Competency,Mid-level\nOwnership,x\n"));
            Assert.Equal(HttpStatusCode.Forbidden, file.StatusCode);
        }
        Assert.Empty(world.Factory.Ai.Requests);
    }

    private static MultipartFormDataContent FileForm(Guid familyId, string text, string name = "framework.csv")
    {
        var file = new ByteArrayContent(Encoding.UTF8.GetBytes(text));
        file.Headers.ContentType = new MediaTypeHeaderValue("text/csv");
        return new MultipartFormDataContent { { new StringContent(familyId.ToString()), "familyId" }, { file, "file", name } };
    }
}
