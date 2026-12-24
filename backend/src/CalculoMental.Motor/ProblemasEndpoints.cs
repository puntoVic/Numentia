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

        grupo.MapPost("/mision", GenerarMision)
            .WithName("GenerarMision")
            .WithSummary("Elige los ejercicios de la misión de hoy entre lo que el niño ya ha practicado.");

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
            .Select(r => r.ARespuesta())
            .ToList();
        var guardadas = Recuperar(solicitud.Dominio, bkt);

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

    private static Ok<MisionDto> GenerarMision(
        SolicitudMision solicitud,
        [FromServices] PlanificadorMision planificador,
        [FromServices] MotorBkt bkt,
        [FromServices] MotorProblemas motor,
        [FromServices] Random azar,
        [FromServices] TimeProvider reloj)
    {
        var jugados = SinVacios(solicitud.Retos, "retos")
            .Select(r => new RetoJugado(
                r.Reto, motor.NumeroMayor(r.Reto), SinVacios(r.Recientes, "recientes").Select(x => x.ARespuesta()).ToList()))
            .ToList();
        var plan = planificador.Planificar(jugados, Recuperar(solicitud.Dominio, bkt), reloj.GetUtcNow());

        var vistos = new List<HuellaProblema>();
        var ejercicios = new List<EjercicioMisionDto>();
        foreach (var ejercicio in plan)
        {
            var problema = motor.GenerarLote(ejercicio.Reto, ejercicio.Nivel, cantidad: 1, azar, vistos)[0];
            vistos.Add(problema.Huella);
            ejercicios.Add(new EjercicioMisionDto(ejercicio.Reto, ejercicio.Apoyo, ProblemaDto.Desde(problema)));
        }

        return TypedResults.Ok(new MisionDto(ejercicios));
    }

    private static List<SkillMastery> Recuperar(IReadOnlyList<DominioDto>? dominio, MotorBkt bkt) =>
        SinVacios(dominio, "dominio")
            .Select(d => bkt.Recuperar(new SkillId(d.Habilidad), d.Probabilidad, d.Respuestas, d.PracticadaEn))
            .ToList();

    /// <summary>La validación de .NET no mira si un elemento de una lista es <c>null</c>: sin esto acabaría en un 500.</summary>
    private static IReadOnlyList<T> SinVacios<T>(IReadOnlyList<T>? lista, string nombre) where T : class =>
        lista is null ? []
        : lista.Any(elemento => elemento is null) ? throw new ExcepcionDeDominio($"«{nombre}» tiene un elemento vacío.")
        : lista;
}
