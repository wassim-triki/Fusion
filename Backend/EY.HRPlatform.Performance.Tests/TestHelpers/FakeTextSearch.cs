using System.Collections.Concurrent;
// Shared by the Performance and Core HR tests (linked into the Core HR project): the shared search library's two seams.
namespace EY.HRPlatform.TextSearch.Fakes;

/// <summary>A stand-in for the model: one dimension per topic word, so "launch" finds every text that mentions it.</summary>
public sealed class FakeTextEmbedder : ITextEmbedder
{
    private static readonly string[] Topics = ["launch", "budget", "hiring"];
    public bool IsAvailable { get; set; } = true;
    public ConcurrentBag<string> Embedded { get; } = [];

    public float[] Embed(string text, bool query)
    {
        if (!query) Embedded.Add(text);
        var vector = new float[E5TextEmbedder.Dimensions];
        var hit = false;
        for (var i = 0; i < Topics.Length; i++)
            if (text.Contains(Topics[i], StringComparison.OrdinalIgnoreCase)) { vector[i] = 1; hit = true; }
        if (!hit) vector[^1] = 1;
        var norm = MathF.Sqrt(vector.Sum(x => x * x));
        return vector.Select(x => x / norm).ToArray();
    }
}

/// <summary>pgvector's job in memory: rows per tenant, cosine ranking over the allowed ids only.</summary>
public sealed class FakeTextVectorStore : ITextVectorStore
{
    private readonly ConcurrentDictionary<(Guid Tenant, Guid Source), (TextVectorRow Row, float[] Vector)> rows = new();

    public Task<IReadOnlyList<TextVectorRow>> RowsAsync(Guid tenantId, CancellationToken cancellationToken)
        => Task.FromResult<IReadOnlyList<TextVectorRow>>(rows.Where(r => r.Key.Tenant == tenantId).Select(r => r.Value.Row).ToList());

    public Task UpsertAsync(Guid tenantId, TextVectorRow row, float[] vector, CancellationToken cancellationToken)
    {
        rows[(tenantId, row.SourceId)] = (row, vector);
        return Task.CompletedTask;
    }

    public Task DeleteAsync(Guid tenantId, IReadOnlyCollection<Guid> sourceIds, CancellationToken cancellationToken)
    {
        foreach (var id in sourceIds) rows.TryRemove((tenantId, id), out _);
        return Task.CompletedTask;
    }

    public Task<IReadOnlyList<TextVectorHit>> NearestAsync(Guid tenantId, float[] query, IReadOnlyCollection<Guid> allowed, double minimum, int take,
        CancellationToken cancellationToken)
        => Task.FromResult<IReadOnlyList<TextVectorHit>>(rows
            .Where(r => r.Key.Tenant == tenantId && allowed.Contains(r.Key.Source))
            .Select(r => new TextVectorHit(r.Key.Source, r.Value.Vector.Zip(query).Sum(p => (double)p.First * p.Second)))
            .Where(hit => hit.Similarity >= minimum)
            .OrderByDescending(hit => hit.Similarity).Take(take).ToList());

    public Task<IReadOnlyList<Guid>> TenantsAsync(CancellationToken cancellationToken)
        => Task.FromResult<IReadOnlyList<Guid>>(rows.Keys.Select(key => key.Tenant).Distinct().ToList());
}
