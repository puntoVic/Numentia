# syntax=docker/dockerfile:1
#
# El único contenedor del backend (ADR 0006): docker build -t numentia-api backend
#
# Las pruebas no se ejecutan aquí: las pasa el pipeline antes de construir las imágenes.

ARG VERSION_DOTNET=10.0

# ── Compilación ──────────────────────────────────────────────────────────────────────────────
FROM mcr.microsoft.com/dotnet/sdk:${VERSION_DOTNET} AS compilacion
WORKDIR /src

# Primero solo lo que decide los paquetes NuGet: esta capa se reutiliza mientras no cambien.
COPY Directory.Build.props Directory.Packages.props ./
COPY src/CalculoMental.Domain/CalculoMental.Domain.csproj                 src/CalculoMental.Domain/
COPY src/CalculoMental.Application/CalculoMental.Application.csproj       src/CalculoMental.Application/
COPY src/CalculoMental.Infrastructure/CalculoMental.Infrastructure.csproj src/CalculoMental.Infrastructure/
COPY src/CalculoMental.Api/CalculoMental.Api.csproj                       src/CalculoMental.Api/
COPY src/CalculoMental.Motor/CalculoMental.Motor.csproj                   src/CalculoMental.Motor/
COPY src/CalculoMental.Cuentas/CalculoMental.Cuentas.csproj               src/CalculoMental.Cuentas/
RUN dotnet restore src/CalculoMental.Api/CalculoMental.Api.csproj

COPY src/ src/
RUN dotnet publish src/CalculoMental.Api/CalculoMental.Api.csproj -c Release --no-restore -o /app

# ── Ejecución ────────────────────────────────────────────────────────────────────────────────
# Ubuntu «chiseled»: sin shell ni gestor de paquetes, usuario sin privilegios (app) y puerto 8080.
# Sin ICU (cultura invariante): el código ya formatea con CultureInfo.InvariantCulture.
FROM mcr.microsoft.com/dotnet/aspnet:${VERSION_DOTNET}-noble-chiseled
WORKDIR /app
EXPOSE 8080
COPY --from=compilacion /app .
ENTRYPOINT ["dotnet", "CalculoMental.Api.dll"]
