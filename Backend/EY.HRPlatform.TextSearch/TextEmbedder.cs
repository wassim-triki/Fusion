using Microsoft.ML.OnnxRuntime;
using Microsoft.ML.OnnxRuntime.Tensors;
using Microsoft.ML.Tokenizers;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace EY.HRPlatform.TextSearch;

/// <summary>Turns text into a unit vector for semantic search. Runs on this machine: the text never leaves Fusion (B-147).</summary>
public interface ITextEmbedder
{
    /// <summary>False when the model isn't installed: indexing and text search are off, everything else runs.</summary>
    bool IsAvailable { get; }

    /// <summary>A passage to index (<paramref name="query"/> false) or a question to search with.</summary>
    float[] Embed(string text, bool query);
}

public sealed class TextEmbedderOptions
{
    /// <summary>Holds <c>model_quantized.onnx</c> and <c>sentencepiece.bpe.model</c> (fusion-dev's <c>embedding-model.ps1</c>).</summary>
    public string ModelDirectory { get; set; } = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Fusion", "models", "multilingual-e5-small");
}

/// <summary>
/// multilingual-e5-small (384 dimensions; English, French and Arabic among ~100 languages), quantized ONNX on the CPU:
/// ~120 MB on disk, ~20 ms a passage. Loaded on first use. XLM-R ids are the SentencePiece ids shifted by one, with
/// &lt;s&gt; 0, &lt;/s&gt; 2 and &lt;unk&gt; 3; vectors are the attention-masked mean, normalised, as the model card says.
/// </summary>
public sealed class E5TextEmbedder(IOptions<TextEmbedderOptions> options, ILogger<E5TextEmbedder> logger) : ITextEmbedder, IDisposable
{
    public const int Dimensions = 384;
    private const int MaxTokens = 512;
    private readonly Lazy<(InferenceSession Session, Tokenizer Tokenizer)?> model = new(() => Load(options.Value.ModelDirectory, logger));

    public bool IsAvailable => model.Value is not null;

    private static (InferenceSession, Tokenizer)? Load(string directory, ILogger logger)
    {
        var onnx = Path.Combine(directory, "model_quantized.onnx");
        var spm = Path.Combine(directory, "sentencepiece.bpe.model");
        if (!File.Exists(onnx) || !File.Exists(spm))
        {
            logger.LogWarning("Text search is off: no embedding model in {Directory}", directory);
            return null;
        }
        using var stream = File.OpenRead(spm);
        var tokenizer = SentencePieceTokenizer.Create(stream, addBeginningOfSentence: false, addEndOfSentence: false);
        var session = new InferenceSession(onnx, new Microsoft.ML.OnnxRuntime.SessionOptions { IntraOpNumThreads = 2, InterOpNumThreads = 1 });
        return (session, tokenizer);
    }

    public float[] Embed(string text, bool query)
    {
        var (session, tokenizer) = model.Value ?? throw new InvalidOperationException("The embedding model isn't installed.");
        var ids = new List<long>(MaxTokens) { 0 };
        ids.AddRange(tokenizer.EncodeToIds((query ? "query: " : "passage: ") + text).Take(MaxTokens - 2).Select(id => id == 0 ? 3L : id + 1L));
        ids.Add(2);
        var length = ids.Count;
        var inputs = new List<NamedOnnxValue>
        {
            NamedOnnxValue.CreateFromTensor("input_ids", new DenseTensor<long>(ids.ToArray(), [1, length])),
            NamedOnnxValue.CreateFromTensor("attention_mask", new DenseTensor<long>(Enumerable.Repeat(1L, length).ToArray(), [1, length])),
            NamedOnnxValue.CreateFromTensor("token_type_ids", new DenseTensor<long>(new long[length], [1, length])),
        };
        using var results = session.Run(inputs);
        var hidden = results[0].AsTensor<float>();
        var vector = new float[Dimensions];
        for (var token = 0; token < length; token++)
            for (var k = 0; k < Dimensions; k++) vector[k] += hidden[0, token, k];
        var norm = MathF.Sqrt(vector.Sum(x => x * x));
        for (var k = 0; k < Dimensions; k++) vector[k] /= norm;
        return vector;
    }

    public void Dispose()
    {
        if (model.IsValueCreated && model.Value is { } loaded) loaded.Session.Dispose();
    }
}
