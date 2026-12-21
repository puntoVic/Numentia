# syntax=docker/dockerfile:1
#
# Una sola receta para los dos contenedores del ADR 0001. Se elige cuál con --target:
#   docker build --target api   -t calculo-mental-api   backend
#   docker build --target motor -t calculo-mental-motor backend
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
RUN dotnet restore src/CalculoMental.Api/CalculoMental.Api.csproj \
 && dotnet restore src/CalculoMental.Motor/CalculoMental.Motor.csproj

COPY src/ src/

FROM compilacion AS publicacion-api
RUN dotnet publish src/CalculoMental.Api/CalculoMental.Api.csproj -c Release --no-restore -o /app

FROM compilacion AS publicacion-motor
RUN dotnet publish src/CalculoMental.Motor/CalculoMental.Motor.csproj -c Release --no-restore -o /app

# ── Ejecución ────────────────────────────────────────────────────────────────────────────────
# Ubuntu «chiseled»: sin shell ni gestor de paquetes, usuario sin privilegios (app) y puerto 8080.
# Sin ICU (cultura invariante): el código ya formatea con CultureInfo.InvariantCulture.
FROM mcr.microsoft.com/dotnet/aspnet:${VERSION_DOTNET}-noble-chiseled AS ejecucion
WORKDIR /app
EXPOSE 8080

FROM ejecucion AS motor
COPY --from=publicacion-motor /app .
ENTRYPOINT ["dotnet", "CalculoMental.Motor.dll"]

FROM ejecucion AS api
COPY --from=publicacion-api /app .
ENTRYPOINT ["dotnet", "CalculoMental.Api.dll"]
