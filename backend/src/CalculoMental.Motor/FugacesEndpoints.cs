using CalculoMental.Domain.Generacion.Fugaces;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;

namespace CalculoMental.Motor;

/// <summary>
/// «Números fugaces» tiene su propio recurso: sus series no se adaptan ronda a ronda
/// como los problemas, así que no necesita lotes ni política de dificultad (ADR 0002).
/// </summary>
public static class FugacesEndpoints
{
    public static IEndpointRouteBuilder MapFugacesEndpoints(this IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("/fugaces").WithTags("Números fugaces");

        grupo.MapPost("/partida", GenerarPartida)
            .WithName("GenerarPartidaFugaz")
            .WithSummary("Genera todas las series de una partida de «Números fugaces».");

        return app;
    }

    private static Ok<PartidaFugazDto> GenerarPartida(
        SolicitudPartidaFugaz solicitud,
        [FromServices] GeneradorSeriesFugaces generador,
        [FromServices] Random azar)
    {
        var series = generador.GenerarPartida(solicitud.Cantidad, solicitud.Rondas, azar);
        return TypedResults.Ok(new PartidaFugazDto(series.Select(SerieFugazDto.Desde).ToList()));
    }
}
