using EY.HRPlatform.CoreHR.Features.People.Changes;
using EY.HRPlatform.CoreHR.Features.Search;
using EY.HRPlatform.CoreHR.Infrastructure.Persistence;
using EY.HRPlatform.CoreHR.Tests.Features.Organization;
using EY.HRPlatform.CoreHR.Tests.TestHelpers;
using EY.HRPlatform.CoreHR.Tests.TestSupport;
using EY.HRPlatform.CoreHR.Domain.Entities;
using EY.HRPlatform.TextSearch;
using EY.HRPlatform.TextSearch.Fakes;
using Microsoft.EntityFrameworkCore;

namespace EY.HRPlatform.CoreHR.Tests.Features.People;

/// <summary>
/// Ask Fusion's search over Core HR's text (B-504): an About for whoever opens profiles, a change's note for whoever
/// sees that upcoming change, a request's words for its requester and approvers; never another company's.
/// </summary>
public sealed partial class TemporalWorkforceMaintenanceRelationalTests
{
    [RelationalDatabaseFact]
    public Task Each_asker_finds_only_the_core_hr_text_they_may_read_and_never_another_companys()
        => WithDatabaseAsync(async (db, ctx, other) =>
        {
            var embedder = new FakeTextEmbedder();
            await AboutAsync(db, ctx.KarimId, "Owns the budget spreadsheets.");
            await AboutAsync(other.Db, other.KarimId, "Budget is my thing too.");
            var change = await JobAsync(db, ctx, ctx.KarimKey, new JobChangeRequest(Today.AddDays(30),
                JobId: db.JobId(ctx.Tenant.TenantId, "Senior Consultant"), Note: "Moves up to run the budget work."));
            var requests = Requests(db, ctx);
            await requests.UpdateSettingsAsync([ChangeApprovalTypes.Job], "test", null, default);
            var asked = await requests.ProposeAsync(ctx.KarimKey, new ProposeChangeRequest(
                new JobChangeRequest(Today.AddDays(40), JobId: SavedJob(db, ctx, "Lead Consultant"), Note: "He carried the budget review."),
                Description: "Promote Karim"), AminaProposes(ctx), default);
            Assert.True(asked.IsSuccess, asked.IsFailure ? asked.Error.Message : null);

            async Task<List<(string Kind, Guid Id)>> Search(CoreTextActor actor, CoreHRDbContext? on = null, Fixture? fixture = null)
            {
                on ??= db;
                fixture ??= ctx;
                var store = new PgTextVectorStore(on, new TextEmbeddingsTable("corehr"));
                var searcher = new TextSearcher(new TextIndex(new CoreTextSources(on), store, embedder, fixture.Tenant), store, embedder, fixture.Tenant);
                var result = await new CoreTextSearchHandler(on, new WorkforceChangeReader(on), searcher).Handle(new CoreTextSearchQuery("budget", actor), default);
                Assert.True(result.Value.Available);
                return result.Value.Hits.Select(hit => (hit.Kind, hit.Id)).OrderBy(hit => hit.Kind).ToList();
            }

            var request = asked.Value.Request!.Id;
            // HR: every About, every upcoming change, every request.
            Assert.Equal([("about", ctx.KarimId), ("change", change.Id), ("request", request)],
                await Search(new CoreTextActor(true, true, null, Hr)));
            // Amina, Karim's manager who asked: his About, the change in her branch, her own request.
            Assert.Equal([("about", ctx.KarimId), ("change", change.Id), ("request", request)],
                await Search(new CoreTextActor(true, true, ctx.AminaId, AminaProposes(ctx))));
            // Youssef manages others: the About only; not the change outside his branch, not Amina's request.
            Assert.Equal([("about", ctx.KarimId)], await Search(new CoreTextActor(true, true, ctx.YoussefId, YoussefProposes(ctx))));
            // Without the directory's right, no About either.
            Assert.Empty(await Search(new CoreTextActor(false, false, null, YoussefProposes(ctx))));
            // The other company's HR finds only its own Karim; the index holds each company's rows apart.
            Assert.Equal([("about", other.KarimId)], await Search(new CoreTextActor(true, true, null, Hr), other.Db, other));
            Assert.Equal(3, (await new PgTextVectorStore(db, new TextEmbeddingsTable("corehr")).RowsAsync(ctx.Tenant.TenantId, default)).Count);
        });

    private static async Task AboutAsync(CoreHRDbContext db, Guid employeeId, string about)
    {
        (await db.Employees.SingleAsync(item => item.Id == employeeId)).SetAbout(about);
        await db.SaveChangesAsync();
    }
}
