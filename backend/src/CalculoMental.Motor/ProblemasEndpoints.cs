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
            .WithSummary("Ajusta el nivel con las respuestas recientes y genera el siguiente lote de problemas.");

        return app;
    }

    private static Ok<RespuestaLote> GenerarLote(
        SolicitudLote solicitud,
        [FromServices] PoliticaDificultad politica,
        [FromServices] MotorProblemas motor,
        [FromServices] Random azar)
    {
        var nivelActual = new NivelDificultad(solicitud.Nivel);
        var recientes = (solicitud.Recientes ?? [])
            .Select(r => new ResultadoReciente(new NivelDificultad(r.Nivel), r.Correcto, TimeSpan.FromMilliseconds(r.TiempoMs)))
            .ToList();

        var nivel = politica.SiguienteNivel(nivelActual, recientes, motor.NumeroMayor(solicitud.Reto));
        var evitar = (solicitud.Evitar ?? []).Select(p => p.AHuella()).ToList();
        var problemas = motor.GenerarLote(solicitud.Reto, nivel, solicitud.Cantidad, azar, evitar);

        var cambio = nivel.Valor.CompareTo(nivelActual.Valor) switch
        {
            > 0 => CambioNivel.Sube,
            < 0 => CambioNivel.Baja,
            _ => CambioNivel.SeMantiene,
        };

        return TypedResults.Ok(new RespuestaLote(nivel.Valor, cambio, problemas.Select(ProblemaDto.Desde).ToList()));
    }
}
