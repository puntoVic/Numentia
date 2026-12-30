using System.Text.Json;
using CalculoMental.Application.Cuentas;
using CalculoMental.Domain.Cuentas;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;

namespace CalculoMental.Cuentas;

internal static class MisNinosEndpoints
{
    /// <summary>Con <see cref="Progreso.MaximoDeLetras"/> basta y sobra. El servidor corta aquí sin llegar a leer lo demás.</summary>
    private const int MaximoDeBytes = 1_000_000;

    private const string Uno = @"/{id:regex(^[0-9a-f]{{16}}\z)}";

    public static void MapMisNinosEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("", Ver)
            .WithName("VerMisNinos")
            .WithSummary("Qué versión hay de cada niño, también de los que se han quitado.");

        app.MapGet(Uno, Traer)
            .WithName("TraerNino")
            .WithSummary("Lo que ha conseguido un niño.");

        app.MapPut($"{Uno}/desde/{{version:int:min(0)}}", Guardar)
            .Accepts<ProgresoDto>("application/json")
            .WithMetadata(new RequestSizeLimitAttribute(MaximoDeBytes))
            .WithName("GuardarNino")
            .WithSummary("Guarda lo de un niño si en la cuenta sigue estando la versión de la que partía; cero si es nuevo.");

        app.MapDelete($"{Uno}/desde/{{version:int:min(1)}}", Quitar)
            .WithName("QuitarNino")
            .WithSummary("Borra lo de un niño si nadie ha guardado nada suyo desde esa versión.");
    }

    private static async Task<Ok<MisNinosDto>> Ver(HttpContext http, [FromServices] MisNinos ninos, CancellationToken cancelacion)
    {
        var suyos = await ninos.VerAsync(SesionEnCurso.De(http).Familia, cancelacion);
        return TypedResults.Ok(new MisNinosDto([.. suyos.Select(n => new ResumenDeNinoDto(n.Id, n.Version, n.GuardadoEn, n.Quitado))]));
    }

    private static async Task<Results<Ok<NinoDto>, NotFound>> Traer(
        string id, HttpContext http, [FromServices] MisNinos ninos, CancellationToken cancelacion) =>
        await ninos.TraerAsync(SesionEnCurso.De(http).Familia, id, cancelacion) is { } nino
            ? TypedResults.Ok(new NinoDto(
                nino.Id,
                nino.Version,
                nino.GuardadoEn,
                nino.Progreso is { } progreso ? new ProgresoDto(progreso.Dibujo, progreso.Datos) : null))
            : TypedResults.NotFound();

    // El cuerpo no es un parámetro a propósito: se leería antes de mirar la sesión, y cualquiera podría hacer leer un mega al servidor.
    private static async Task<Results<Ok<VersionGuardada>, ProblemHttpResult>> Guardar(
        string id, int version, HttpContext http, [FromServices] MisNinos ninos, CancellationToken cancelacion)
    {
        var familia = SesionEnCurso.De(http).Familia;
        var solicitud = await LeerAsync(http, cancelacion);
        return await ninos.GuardarAsync(familia, id, version, new Progreso(solicitud.Dibujo, solicitud.Datos), cancelacion) switch
        {
            ResultadoGuardar.Guardado guardado => TypedResults.Ok(new VersionGuardada(guardado.Version)),
            ResultadoGuardar.HayOtraVersion => HayOtraVersion(),
            _ => TypedResults.Problem(statusCode: StatusCodes.Status422UnprocessableEntity, title: "En esta cuenta no caben más niños."),
        };
    }

    private static async Task<Results<NoContent, ProblemHttpResult>> Quitar(
        string id, int version, HttpContext http, [FromServices] MisNinos ninos, CancellationToken cancelacion) =>
        await ninos.QuitarAsync(SesionEnCurso.De(http).Familia, id, version, cancelacion) ? TypedResults.NoContent() : HayOtraVersion();

    private static ProblemHttpResult HayOtraVersion() =>
        TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "En la cuenta hay otra versión.");

    private static async Task<ProgresoDto> LeerAsync(HttpContext http, CancellationToken cancelacion)
    {
        try
        {
            return await http.Request.ReadFromJsonAsync<ProgresoDto>(cancelacion) ?? throw new BadHttpRequestException("Falta el progreso.");
        }
        catch (JsonException e)
        {
            throw new BadHttpRequestException("El progreso no se entiende.", e);
        }
    }
}
