using Microsoft.Extensions.Caching.Memory;
using SkiaSharp;

namespace EY.HRPlatform.CoreHR.Infrastructure.Photos;

/// <summary>Produces and caches small versions of photos already found by the authorized read.</summary>
public sealed class EmployeeAvatars : IDisposable
{
    private const int Edge = 96;
    private const int MaxPixels = 12_000_000;
    private readonly MemoryCache cache = new(new MemoryCacheOptions { SizeLimit = 16 * 1024 * 1024 });
    private readonly SemaphoreSlim decoders = new(2);

    public async Task<byte[]?> GetAsync(string storageKey, Stream source, CancellationToken cancellationToken)
    {
        if (!source.CanSeek)
            return null;
        if (cache.TryGetValue(storageKey, out byte[]? avatar))
            return avatar;

        await decoders.WaitAsync(cancellationToken);
        try
        {
            if (cache.TryGetValue(storageKey, out avatar))
                return avatar;

            try
            {
                avatar = Resize(source);
            }
            finally
            {
                source.Position = 0;
            }

            cache.Set(storageKey, avatar, new MemoryCacheEntryOptions
            {
                Size = (avatar?.Length ?? 0) + 256,
                AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(30),
            });
            return avatar;
        }
        finally
        {
            decoders.Release();
        }
    }

    private static byte[]? Resize(Stream source)
    {
        using var wrapper = new SKManagedStream(source, disposeManagedStream: false);
        using var codec = SKCodec.Create(wrapper);
        if (codec is null)
            return null;

        var info = codec.Info;
        // Fall back to the browser for oriented, animated or unusually large originals.
        if ((long)info.Width * info.Height > MaxPixels || codec.EncodedOrigin != SKEncodedOrigin.TopLeft || codec.FrameCount > 1)
            return null;

        var alpha = info.AlphaType == SKAlphaType.Opaque ? SKAlphaType.Opaque : SKAlphaType.Premul;
        using var bitmap = new SKBitmap(info.WithColorType(SKColorType.Rgba8888).WithAlphaType(alpha));
        if (codec.GetPixels(bitmap.Info, bitmap.GetPixels()) != SKCodecResult.Success)
            return null;

        var scale = Math.Min(1.0, (double)Edge / Math.Max(info.Width, info.Height));
        var size = new SKSizeI(Math.Max(1, (int)Math.Round(info.Width * scale)), Math.Max(1, (int)Math.Round(info.Height * scale)));
        using var thumbnail = scale < 1 ? bitmap.Resize(size, new SKSamplingOptions(SKCubicResampler.Mitchell)) : null;
        if (scale < 1 && thumbnail is null)
            return null;

        using var encoded = (thumbnail ?? bitmap).Encode(SKEncodedImageFormat.Webp, 78);
        return encoded is not null && encoded.Size < source.Length ? encoded.ToArray() : null;
    }

    public void Dispose()
    {
        cache.Dispose();
        decoders.Dispose();
    }
}
