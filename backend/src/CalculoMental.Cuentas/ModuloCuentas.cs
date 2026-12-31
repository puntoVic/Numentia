using System.Threading.RateLimiting;
using CalculoMental.Application.Cuentas;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CalculoMental.Cuentas;

/// <summary>Lo único que la API conoce de las cuentas. Si están apagadas no llama a nada de aquí, y sus rutas no existen.</summary>
public static class ModuloCuentas
{
    internal const string LimiteDeCodigos = "cuentas-codigos";

    public static bool HayCuentas(this IConfiguration configuracion) => Leer(configuracion).Activas;

    public static IServiceCollection AddCuentas(this IServiceCollection servicios, IConfiguration configuracion)
    {
        var opciones = Leer(configuracion);
        if (opciones.ClaveCodigos.Length < CuentasOpciones.LongitudMinimaDeLaClave)
        {
            // Mejor que no arranque a que arranque sin protección.
            throw new InvalidOperationException($"«Cuentas:ClaveCodigos» necesita al menos {CuentasOpciones.LongitudMinimaDeLaClave} caracteres.");
        }

        if (opciones is not { CorreosPorDia: > 0, CodigosPorHoraYDireccion: > 0 })
        {
            throw new InvalidOperationException("Cuentas: los límites deben ser mayores que cero.");
        }

        servicios.AddSingleton(opciones);
        servicios.AddSingleton<EntrarConCorreo>();
        servicios.AddSingleton<MiCuenta>();
        servicios.AddSingleton<MisNinos>();
        servicios.AddSingleton<BorrarSinUsar>();
        servicios.AddHostedService<LimpiezaDiaria>();
        servicios.TryAddSingleton(TimeProvider.System);

        // Pedir códigos tiene un límite mucho más bajo que jugar: cada uno es un correo. La dirección solo está en memoria.
        servicios.AddRateLimiter(limites => limites.AddPolicy(LimiteDeCodigos, contexto => RateLimitPartition.GetTokenBucketLimiter(
            contexto.Connection.RemoteIpAddress?.ToString() ?? "desconocida",
            _ => new TokenBucketRateLimiterOptions
            {
                TokenLimit = opciones.CodigosPorHoraYDireccion,
                TokensPerPeriod = 1,
                ReplenishmentPeriod = TimeSpan.FromHours(1) / opciones.CodigosPorHoraYDireccion,
            })));

        // Tiene que llamarse desde este proyecto: así se validan sus contratos y no solo los de la API.
        return servicios.AddValidation();
    }

    public static IEndpointRouteBuilder MapCuentas(this IEndpointRouteBuilder app)
    {
        var cuentas = app.MapGroup("").WithTags("Cuentas").AddEndpointFilter(SinGuardarEnCache);
        cuentas.MapEntrarEndpoints();

        // Lo que se añada a este grupo queda protegido sin tener que acordarse.
        var mia = cuentas.MapGroup("/mia").AddEndpointFilter<ExigirSesion>();
        mia.MapMiCuentaEndpoints();
        mia.MapGroup("/ninos").MapMisNinosEndpoints();
        return app;
    }

    private static CuentasOpciones Leer(IConfiguration configuracion) =>
        configuracion.GetSection(CuentasOpciones.Seccion).Get<CuentasOpciones>() ?? new CuentasOpciones();

    private static ValueTask<object?> SinGuardarEnCache(EndpointFilterInvocationContext contexto, EndpointFilterDelegate siguiente)
    {
        contexto.HttpContext.Response.Headers.CacheControl = "no-store";
        return siguiente(contexto);
    }
}
