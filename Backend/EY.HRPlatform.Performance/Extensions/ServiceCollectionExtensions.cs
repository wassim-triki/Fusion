using EY.HRPlatform.TextSearch;
using EY.HRPlatform.SharedKernel.Auth;
using System.Threading.RateLimiting;
using System.Security.Claims;
using EY.HRPlatform.Performance.Features.Ai;
using EY.HRPlatform.Performance.Infrastructure.Ai;
using EY.HRPlatform.SharedKernel.Ai;
using EY.HRPlatform.Performance.Infrastructure.Notifications;
using EY.HRPlatform.Performance.Infrastructure.Audit;
using EY.HRPlatform.Performance.Features.Notifications;
using EY.HRPlatform.Performance.Features.Population;
using EY.HRPlatform.Performance.Features.Security;
using EY.HRPlatform.Performance.Infrastructure.Core;
using EY.HRPlatform.Performance.Infrastructure.Identity;
using EY.HRPlatform.Performance.Infrastructure.Evidence;
using EY.HRPlatform.Performance.Infrastructure.Persistence;
using EY.HRPlatform.Performance.Infrastructure.Persistence.Interceptors;
using EY.HRPlatform.SharedKernel.Multitenancy;
using EY.HRPlatform.SharedKernel.Notifications;
using EY.HRPlatform.SharedKernel.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace EY.HRPlatform.Performance.Extensions;

public static class ServiceCollectionExtensions
{
    public static IServiceCollection AddPerformanceApplication(this IServiceCollection services, IConfiguration configuration, IHostEnvironment environment)
    {
        services.AddMediatR(cfg => cfg.RegisterServicesFromAssemblyContaining<Program>());
        services.AddHttpContextAccessor();
        services.AddMemoryCache();

        services.AddScoped<IPerformanceAccessPolicyService, PerformanceAccessPolicyService>();
        services.AddScoped<PerformanceViewer>();
        services.AddScoped<IPerformanceAudit, PerformanceAudit>();
        services.Configure<PerformanceNotificationOptions>(configuration.GetSection("Notifications"));
        services.AddScoped<IPerformanceNotifications, PerformanceNotifications>();
        services.AddScoped<IPerformanceNotificationSender, SmtpPerformanceNotificationSender>();
        services.AddScoped<PerformanceNotificationDispatcher>();
        services.AddSingleton<EvidenceUploadSweeper>();
        services.AddSingleton<PerformanceNotificationRetention>();
        services.AddSingleton<EY.HRPlatform.Performance.Features.OneOnOnes.OneOnOneReconciler>();
        services.AddSingleton<EY.HRPlatform.Performance.Features.Reviews.ReviewReminderScanner>();
        services.AddSingleton<EY.HRPlatform.Performance.Features.Goals.GoalUpdateReminderScanner>();
        services.AddSingleton<EY.HRPlatform.Performance.Features.Reviews.ReviewRoundOpeningScanner>();
        services.AddSingleton<EY.HRPlatform.Performance.Features.Cycles.YearJoinersScanner>();
        services.AddHostedService<PerformanceBackgroundWorker>();
        services.AddScoped<PopulationResolutionService>();

        // Evidence files live in a folder on disk. Hosted, the folder is named on purpose (a private volume that is
        // backed up); files next to the program would be lost at the next update, so Fusion refuses to start (B-053).
        var evidenceRoot = configuration["Evidence:LocalRootPath"];
        if (string.IsNullOrWhiteSpace(evidenceRoot))
        {
            if (!environment.IsDevelopment() && !environment.IsEnvironment("Testing"))
                throw new InvalidOperationException("Evidence:LocalRootPath is not configured: outside Development, evidence files need a private folder that is kept and backed up.");
            evidenceRoot = Path.Combine(AppContext.BaseDirectory, "evidence-store");
        }
        services.AddScoped<IPerformanceEvidenceStore>(sp =>
            new LocalPerformanceEvidenceStore(sp.GetRequiredService<ITenantContext>(), evidenceRoot));

        var internalAuth = configuration
            .GetSection(InternalServiceAuthenticationOptions.SectionName)
            .Get<InternalServiceAuthenticationOptions>() ?? new InternalServiceAuthenticationOptions();
        services.AddSingleton<IInternalServiceRequestSigner>(_ => new InternalServiceRequestSigner(internalAuth));

        services.AddSingleton<EY.HRPlatform.SharedKernel.Imports.ISafeTabularSourceReader, EY.HRPlatform.SharedKernel.Imports.SafeTabularSourceReader>();
        services.AddHttpClient<ICoreWorkforceClient, CoreWorkforceClient>(client =>
        {
            var baseUrl = configuration["ServiceUrls:CoreHRApiBaseUrl"];
            if (string.IsNullOrWhiteSpace(baseUrl))
            {
                throw new InvalidOperationException(
                    "ServiceUrls:CoreHRApiBaseUrl is not configured. Set it via environment variable or appsettings.");
            }

            client.Timeout = TimeSpan.FromSeconds(10);
            client.BaseAddress = new Uri(baseUrl.EndsWith('/') ? baseUrl : $"{baseUrl}/");
        });

        services.AddHttpClient<INotificationAudienceClient, NotificationAudienceClient>(client =>
        {
            var baseUrl = configuration["ServiceUrls:IdentityApiBaseUrl"];
            if (string.IsNullOrWhiteSpace(baseUrl))
            {
                throw new InvalidOperationException(
                    "ServiceUrls:IdentityApiBaseUrl is not configured. Set it via environment variable or appsettings.");
            }

            client.Timeout = TimeSpan.FromSeconds(10);
            client.BaseAddress = new Uri(baseUrl.EndsWith('/') ? baseUrl : $"{baseUrl}/");
        });

        services.AddHttpClient<IPermissionHoldersClient, PermissionHoldersClient>(client =>
        {
            var baseUrl = configuration["ServiceUrls:IdentityApiBaseUrl"];
            if (string.IsNullOrWhiteSpace(baseUrl))
            {
                throw new InvalidOperationException(
                    "ServiceUrls:IdentityApiBaseUrl is not configured. Set it via environment variable or appsettings.");
            }

            client.Timeout = TimeSpan.FromSeconds(10);
            client.BaseAddress = new Uri(baseUrl.EndsWith('/') ? baseUrl : $"{baseUrl}/");
        });

        var ai = PerformanceAiOptions.From(configuration);
        services.AddSingleton(ai);
        services.AddSingleton(new AiAvailability(ai.IsConfigured));
        services.AddHttpClient<IPerformanceAiProvider, PerformanceAiProvider>(client =>
        {
            // The provider's own linked token enforces the call budget.
            client.Timeout = Timeout.InfiniteTimeSpan;
        }).ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler { AllowAutoRedirect = false });
        services.AddSingleton<KeptAiAnswers>();
        // Ask Fusion's text search (B-147): a local model, so the text never leaves Fusion; off when it isn't installed.
        services.AddTextSearch<PerformanceDbContext, EY.HRPlatform.Performance.Features.Search.PerformanceTextSources>(configuration, environment, "performance");
        // Per person, per tenant: one author cannot spend the provider budget Core HR imports share.
        services.AddRateLimiter(limiter =>
        {
            limiter.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            limiter.AddPolicy(ObjectiveCoachVersions.RateLimitPolicy, context => RateLimitPartition.GetFixedWindowLimiter(
                $"{context.User.GetTenantId()}:{context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value}",
                _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = ObjectiveCoachVersions.CallsPerMinute,
                    Window = TimeSpan.FromMinutes(1),
                    QueueLimit = 0,
                }));
            limiter.AddPolicy(ReviewDraftVersions.RateLimitPolicy, context => RateLimitPartition.GetFixedWindowLimiter(
                $"{context.User.GetTenantId()}:{context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value}",
                _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = ReviewDraftVersions.CallsPerMinute,
                    Window = TimeSpan.FromMinutes(1),
                    QueueLimit = 0,
                }));
        });

        return services;
    }

    public static IServiceCollection AddPerformanceMultitenancy(this IServiceCollection services)
    {
        services.AddScoped<TenantContext>();
        services.AddScoped<ITenantContext>(sp => sp.GetRequiredService<TenantContext>());
        services.AddScoped<TenantSaveChangesInterceptor>();
        services.AddScoped<AuditAppendOnlyInterceptor>();
        services.AddSingleton<DemoClockStampInterceptor>();
        return services;
    }

    public static IServiceCollection AddPerformancePersistence(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("PerformanceDb");
        if (string.IsNullOrWhiteSpace(connectionString))
            throw new InvalidOperationException("ConnectionStrings:PerformanceDb is not configured. Set it via environment variable or appsettings.");

        // The live nudge (B-153): a new or read notification tells its recipient's open tabs to refetch.
        services.AddFeedNudges(PerformanceFeed.Channel, connectionString);

        services.AddDbContext<PerformanceDbContext>((sp, options) =>
        {
            options.UseNpgsql(
                connectionString,
                npgsql => npgsql.MigrationsHistoryTable("__EFMigrationsHistory", "performance"));

            var tenantInterceptor = sp.GetService<TenantSaveChangesInterceptor>()
                ?? throw new InvalidOperationException(
                    "TenantSaveChangesInterceptor is not registered. Ensure AddPerformanceMultitenancy() is called.");
            options.AddInterceptors(
                tenantInterceptor,
                sp.GetRequiredService<AuditAppendOnlyInterceptor>(),
                sp.GetRequiredService<DemoClockStampInterceptor>(),
                sp.GetRequiredService<FeedNudgeInterceptor>());
        });

        services.AddHealthChecks()
            .AddDbContextCheck<PerformanceDbContext>(name: "performance-db", tags: ["ready"]);

        return services;
    }
}
