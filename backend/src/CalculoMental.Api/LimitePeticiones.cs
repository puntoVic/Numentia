using System.Globalization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;

namespace CalculoMental.Api;

/// <summary>Cuántas peticiones admite el gateway de cada dirección IP (sección «LimitePeticiones»).</summary>
public sealed class OpcionesLimitePeticiones
{
    public const string Seccion = "LimitePeticiones";

    /// <summary>
    /// Peticiones que se admiten de golpe. Una partida hace unas pocas, pero todas las tablets de una
    /// casa o de una clase salen a Internet con la misma dirección.
    /// </summary>
    public int Rafaga { get; init; } = 120;

    /// <summary>Peticiones que se recuperan cada segundo.</summary>
    public int PorSegundo { get; init; } = 2;
}

/// <summary>
/// Límite de peticiones por cliente. Evita que alguien acapare la única réplica; no evita que el
/// tráfico la mantenga encendida, así que no sustituye a la alerta de gasto.
/// </summary>
public static class LimitePeticiones
{
    public const string PorCliente = "por-cliente";

    public static IServiceCollection AddLimitePeticiones(this IServiceCollection servicios, IConfiguration configuracion)
    {
        servicios.AddOptions<OpcionesLimitePeticiones>()
            .Bind(configuracion.GetSection(OpcionesLimitePeticiones.Seccion))
            .Validate(o => o is { Rafaga: > 0, PorSegundo: > 0 }, "LimitePeticiones: los valores deben ser mayores que cero.")
            .ValidateOnStart();

        // El ingress de Container Apps añade al final de X-Forwarded-For la dirección de quien se conecta.
        // Lo anterior lo puede inventar el cliente, así que solo se lee ese último valor.
        servicios.Configure<ForwardedHeadersOptions>(opciones =>
        {
            opciones.ForwardedHeaders = ForwardedHeaders.XForwardedFor;
            opciones.ForwardLimit = 1;
            // Al contenedor solo se llega por el ingress, y su dirección no es fija.
            opciones.KnownIPNetworks.Clear();
            opciones.KnownProxies.Clear();
        });

        return servicios.AddRateLimiter(opciones =>
        {
            opciones.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            opciones.OnRejected = IndicarCuandoReintentar;
            opciones.AddPolicy(PorCliente, contexto =>
            {
                var limites = contexto.RequestServices.GetRequiredService<IOptions<OpcionesLimitePeticiones>>().Value;
                return RateLimitPartition.GetTokenBucketLimiter(
                    contexto.Connection.RemoteIpAddress?.ToString() ?? "desconocida",
                    _ => new TokenBucketRateLimiterOptions
                    {
                        TokenLimit = limites.Rafaga,
                        TokensPerPeriod = limites.PorSegundo,
                        ReplenishmentPeriod = TimeSpan.FromSeconds(1),
                    });
            });
        });
    }

    private static ValueTask IndicarCuandoReintentar(OnRejectedContext contexto, CancellationToken cancelacion)
    {
        if (contexto.Lease.TryGetMetadata(MetadataName.RetryAfter, out var espera))
        {
            contexto.HttpContext.Response.Headers.RetryAfter =
                Math.Ceiling(espera.TotalSeconds).ToString(CultureInfo.InvariantCulture);
        }

        return ValueTask.CompletedTask;
    }
}
