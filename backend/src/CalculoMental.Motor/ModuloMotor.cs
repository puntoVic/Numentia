using CalculoMental.Domain.Aprendizaje;
using CalculoMental.Domain.Generacion;
using CalculoMental.Domain.Generacion.Fugaces;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CalculoMental.Motor;

/// <summary>
/// Lo único que la API conoce del motor: cómo registrarlo y dónde colgar sus rutas. Mientras sea así,
/// volver a sacarlo a su propio servicio no toca ni el dominio ni la app (ADR 0006).
/// </summary>
public static class ModuloMotor
{
    public static IServiceCollection AddMotor(this IServiceCollection servicios, IConfiguration configuracion)
    {
        // Reglas puras y sin estado → singletons.
        var reglas = configuracion.GetSection("Bkt").Get<ReglasBkt>() ?? new ReglasBkt();
        servicios.AddSingleton(new MotorBkt(reglas)); // unas reglas incoherentes impiden arrancar, no fallan jugando
        servicios.AddSingleton<MotorAdaptativo>();
        servicios.AddSingleton<PlanificadorMision>();
        servicios.AddSingleton(MotorProblemas.ConTodosLosRetos());
        servicios.AddSingleton<GeneradorSeriesFugaces>();
        servicios.TryAddSingleton(Random.Shared); // thread-safe; las pruebas usan una semilla fija
        servicios.TryAddSingleton(TimeProvider.System);

        // Tiene que llamarse desde este proyecto: así se validan sus contratos y no solo los de la API.
        return servicios.AddValidation();
    }

    public static IEndpointRouteBuilder MapMotor(this IEndpointRouteBuilder app) =>
        app.MapProblemasEndpoints().MapFugacesEndpoints();
}
