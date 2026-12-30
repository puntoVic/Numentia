using CalculoMental.Application.Cuentas;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;

namespace CalculoMental.Cuentas;

internal static class MiCuentaEndpoints
{
    public static void MapMiCuentaEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("", Ver)
            .WithName("VerMiCuenta")
            .WithSummary("El correo, el permiso y los dispositivos que han entrado.");

        app.MapDelete("", Borrar)
            .WithName("BorrarMiCuenta")
            .WithSummary("Borra del servidor todo lo de la familia. No se puede deshacer.");

        app.MapDelete("/sesion", Salir)
            .WithName("Salir")
            .WithSummary("Cierra la sesión de este dispositivo.");

        app.MapDelete("/dispositivos/{id:length(16)}", CerrarOtro)
            .WithName("CerrarDispositivo")
            .WithSummary("Cierra la sesión de un dispositivo de la misma cuenta.");
    }

    private static async Task<IResult> Ver(HttpContext http, [FromServices] MiCuenta cuentas, CancellationToken cancelacion)
    {
        var sesion = SesionEnCurso.De(http);
        if (await cuentas.VerAsync(sesion.Familia, cancelacion) is not var (cuenta, sesiones))
        {
            return ExigirSesion.NoVale(http); // La han borrado desde otro dispositivo en este momento.
        }

        return TypedResults.Ok(new MiCuentaDto(
            cuenta.Correo.Valor,
            cuenta.CreadaEn,
            new PermisoDto(cuenta.Permiso.Version, cuenta.Permiso.AceptadoEn),
            [.. sesiones.Select(s => new DispositivoDto(s.Id, s.Dispositivo, s.AbiertaEn, s.VistaEn, EsEste: s.Id == sesion.Id))]));
    }

    private static async Task<NoContent> Borrar(HttpContext http, [FromServices] MiCuenta cuentas, CancellationToken cancelacion)
    {
        await cuentas.BorrarAsync(SesionEnCurso.De(http).Familia, cancelacion);
        return TypedResults.NoContent();
    }

    private static async Task<NoContent> Salir(HttpContext http, [FromServices] MiCuenta cuentas, CancellationToken cancelacion)
    {
        var sesion = SesionEnCurso.De(http);
        await cuentas.CerrarSesionAsync(sesion.Familia, sesion.Id, cancelacion);
        return TypedResults.NoContent();
    }

    private static async Task<NoContent> CerrarOtro(string id, HttpContext http, [FromServices] MiCuenta cuentas, CancellationToken cancelacion)
    {
        await cuentas.CerrarSesionAsync(SesionEnCurso.De(http).Familia, id, cancelacion);
        return TypedResults.NoContent();
    }
}
