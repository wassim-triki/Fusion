using System.Text;
using System.Threading.RateLimiting;
using EY.HRPlatform.Assistant.Ai;
using EY.HRPlatform.Assistant.Answers;
using EY.HRPlatform.Assistant.Controllers;
using EY.HRPlatform.Assistant.Skills;
using EY.HRPlatform.SharedKernel.Ai;
using EY.HRPlatform.SharedKernel.Assistant;
using EY.HRPlatform.SharedKernel.Auth;
using EY.HRPlatform.SharedKernel.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.IdentityModel.Tokens;
using Serilog;

var builder = WebApplication.CreateBuilder(args);

builder.Host.UseSerilog((ctx, cfg) => cfg.ReadFrom.Configuration(ctx.Configuration));

// Ask Fusion (B-147): no database and no service identity. Modules plug in with their own skills (B-502), which it
// reaches only through the Gateway with the asker's own sign-in, so every module keeps deciding what the asker may see.
var jwtSecret = builder.Configuration["Jwt:Secret"];
if (string.IsNullOrEmpty(jwtSecret)) throw new InvalidOperationException("Jwt:Secret is not configured.");
var gatewayUrl = builder.Configuration["ServiceUrls:GatewayBaseUrl"];
if (string.IsNullOrWhiteSpace(gatewayUrl) || !Uri.TryCreate(gatewayUrl, UriKind.Absolute, out var gatewayUri))
    throw new InvalidOperationException("ServiceUrls:GatewayBaseUrl is not configured: every lookup goes through the Gateway.");

builder.Services.AddControllers();
builder.Services.AddHttpContextAccessor();
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidAudience = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret)),
            ClockSkew = TimeSpan.Zero,
        };
    });

// Everyone in a company that has Ask Fusion (B-503), each within their own reach (Q2); never a Platform session, which has no company.
builder.Services.AddModuleEntitlementAuthorization();
builder.Services.AddAuthorization(options =>
{
    var assistantPolicy = new AuthorizationPolicyBuilder()
        .RequireAuthenticatedUser()
        .AddRequirements(new ModuleEntitlementRequirement(ModuleEntitlements.Assistant))
        .Build();
    options.DefaultPolicy = assistantPolicy;
    options.FallbackPolicy = assistantPolicy;
});

var asksPerTenMinutes = Math.Max(1, builder.Configuration.GetValue("Assistant:AsksPerTenMinutes", 30));
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy(AssistantRateLimits.Ask, context => RateLimitPartition.GetFixedWindowLimiter(
        context.User.GetUserId().ToString(),
        _ => new FixedWindowRateLimiterOptions { PermitLimit = asksPerTenMinutes, Window = TimeSpan.FromMinutes(10), QueueLimit = 0 }));
});

var ai = AssistantAiOptions.From(builder.Configuration);
builder.Services.AddSingleton(ai);
builder.Services.AddSingleton(new AiAvailability(ai.Configured));
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddHttpClient<GroqToolChat>(client =>
{
    if (GroqEndpoint.IsAllowed(ai.Endpoint)) client.BaseAddress = GroqEndpoint.BaseAddress(ai.Endpoint);
    client.Timeout = TimeSpan.FromSeconds(Math.Clamp(ai.TimeoutSeconds, 5, 60));
});
builder.Services.AddHttpClient<FusionGateway>(client =>
{
    client.BaseAddress = new Uri(gatewayUri.ToString().TrimEnd('/') + "/");
    client.Timeout = TimeSpan.FromSeconds(10);
});
builder.Services.AddSingleton(AssistantModules.From(builder.Configuration));
builder.Services.AddScoped<ModuleSkills>();
builder.Services.AddScoped<AskService>();
builder.Services.AddHealthChecks();

GatewayOnlyBindingGuard.Verify(
    "Assistant",
    builder.Configuration["Urls"] ?? builder.Configuration["ASPNETCORE_URLS"],
    builder.Configuration);

var app = builder.Build();

app.UseSerilogRequestLogging();
app.UseAuthentication();
app.UseMiddleware<ReadOnlyViewMiddleware>(); // seeing Fusion as someone is read-only
app.UseAuthorization();
app.UseRateLimiter();

app.MapControllers();
app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false }).AllowAnonymous();

app.Run();

/// <summary>Exposed so integration tests can host this boundary.</summary>
public partial class Program;
