using CalculoMental.Domain.Aprendizaje;
using CalculoMental.Domain.Comun;
using CalculoMental.Domain.Generacion;
using CalculoMental.Domain.Sesiones;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;

namespace CalculoMental.Motor;

public static class ProblemasEndpoints
{
    public static IEndpointRouteBuilder MapProblemasEndpoints(this IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("/problemas").WithTags("Problemas");

        grupo.MapPost("/lote", GenerarLote)
            .WithName("GenerarLote")
            .WithSummary("Actualiza el dominio con las respuestas nuevas, decide el nivel y genera el siguiente lote de problemas.");

        return app;
    }

    private static Ok<RespuestaLote> GenerarLote(
        SolicitudLote solicitud,
        [FromServices] MotorAdaptativo adaptativo,
        [FromServices] MotorBkt bkt,
        [FromServices] MotorProblemas motor,
        [FromServices] Random azar,
        [FromServices] TimeProvider reloj)
    {
        var nivelActual = solicitud.Nivel is { } n ? new NivelDificultad(n) : null;
        var nuevas = SinVacios(solicitud.Recientes, "recientes")
            .Select(r => new RespuestaNueva(new NivelDificultad(r.Nivel), r.Correcto, TimeSpan.FromMilliseconds(r.TiempoMs)))
            .ToList();
        var guardadas = SinVacios(solicitud.Dominio, "dominio")
            .Select(d => bkt.Recuperar(new SkillId(d.Habilidad), d.Probabilidad, d.Respuestas, d.PracticadaEn))
            .ToList();

        var plan = adaptativo.Planificar(
            solicitud.Reto, motor.NumeroMayor(solicitud.Reto), nivelActual, nuevas, guardadas, reloj.GetUtcNow());

        var evitar = SinVacios(solicitud.Evitar, "evitar").Select(p => p.AHuella()).ToList();
        var problemas = motor.GenerarLote(solicitud.Reto, plan.Nivel, solicitud.Cantidad, azar, evitar);

        // La primera vez no hay nada que celebrar, aunque empiece en un nivel alto.
        var cambio = plan.Nivel.Valor.CompareTo(nivelActual?.Valor ?? plan.Nivel.Valor) switch
        {
            > 0 => CambioNivel.Sube,
            < 0 => CambioNivel.Baja,
            _ => CambioNivel.SeMantiene,
        };

        return TypedResults.Ok(new RespuestaLote(
            plan.Nivel.Valor,
            cambio,
            problemas.Select(ProblemaDto.Desde).ToList(),
            plan.Apoyo,
            plan.Actualizadas.Select(DominioDto.Desde).ToList()));
    }

    /// <summary>La validación de .NET no mira si un elemento de una lista es <c>null</c>: sin esto acabaría en un 500.</summary>
    private static IReadOnlyList<T> SinVacios<T>(IReadOnlyList<T>? lista, string nombre) where T : class =>
        lista is null ? []
        : lista.Any(elemento => elemento is null) ? throw new ExcepcionDeDominio($"«{nombre}» tiene un elemento vacío.")
        : lista;
}
