# syntax=docker/dockerfile:1
# One recipe for our five services; SERVICE is Gateway, Identity, CoreHR, Performance or Assistant.
# Build context: Backend/. What it leaves out: backend.Dockerfile.dockerignore.

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
# Every project's packages first, in one layer the five images share.
COPY EY.HRPlatform.SharedKernel/*.csproj EY.HRPlatform.SharedKernel/
COPY EY.HRPlatform.TextSearch/*.csproj EY.HRPlatform.TextSearch/
COPY EY.HRPlatform.Gateway/*.csproj EY.HRPlatform.Gateway/
COPY EY.HRPlatform.Identity/*.csproj EY.HRPlatform.Identity/
COPY EY.HRPlatform.CoreHR/*.csproj EY.HRPlatform.CoreHR/
COPY EY.HRPlatform.Performance/*.csproj EY.HRPlatform.Performance/
COPY EY.HRPlatform.Assistant/*.csproj EY.HRPlatform.Assistant/
RUN for service in Gateway Identity CoreHR Performance Assistant; do \
      dotnet restore "EY.HRPlatform.$service" -r linux-x64 || exit 1; \
    done
COPY . .
ARG SERVICE
RUN dotnet publish "EY.HRPlatform.$SERVICE" -c Release -r linux-x64 --self-contained false --no-restore -o /app

# Ubuntu, not alpine or chiseled: the services need language and time zone data, and text search needs glibc.
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
ARG SERVICE
# curl answers the health check; Performance's review PDFs need a font with Arabic letters.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl $([ "$SERVICE" = Performance ] && echo fonts-noto-core) \
    && rm -rf /var/lib/apt/lists/*
# Photos and evidence live in volumes mounted here, owned by the user the service runs as.
RUN mkdir -p /data && chown $APP_UID /data
WORKDIR /app
COPY --from=build /app .
ENV ASPNETCORE_ENVIRONMENT=Production ASPNETCORE_URLS=http://+:8080 DOTNET_gcServer=0
EXPOSE 8080
USER $APP_UID
# compose.yml names the service's file. No shell in between: it would drop the Gateway's settings that have a dash.
ENTRYPOINT ["dotnet"]
