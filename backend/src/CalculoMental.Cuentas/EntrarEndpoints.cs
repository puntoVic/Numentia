using System.Globalization;
using CalculoMental.Application.Cuentas;
using CalculoMental.Domain.Cuentas;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;

namespace CalculoMental.Cuentas;

internal static class EntrarEndpoints
{
    public static void MapEntrarEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/codigo", PedirCodigo)
            .RequireRateLimiting(ModuloCuentas.LimiteDeCodigos)
            .WithName("PedirCodigo")
            .WithSummary("Manda un código al correo. Contesta lo mismo tenga cuenta o no.");

        app.MapPost("/entrar", Entrar)
            .WithName("Entrar")
            .WithSummary("Cambia el código por una sesión. La primera vez crea la cuenta.");
    }

    private static async Task<Results<Ok<CodigoEnviado>, ProblemHttpResult>> PedirCodigo(
        SolicitudCodigo solicitud, HttpResponse respuesta, [FromServices] EntrarConCorreo entrar, CancellationToken cancelacion)
    {
        switch (await entrar.PedirCodigoAsync(new Correo(solicitud.Correo), cancelacion))
        {
            case ResultadoPedir.Enviado enviado:
                return TypedResults.Ok(new CodigoEnviado(enviado.Peticion, (int)AccesoPorCorreo.Vigencia.TotalSeconds));

            case ResultadoPedir.HayQueEsperar { Espera: var espera }:
                var segundos = (int)Math.Ceiling(espera.TotalSeconds);
                respuesta.Headers.RetryAfter = segundos.ToString(CultureInfo.InvariantCulture);
                return TypedResults.Problem(
                    statusCode: StatusCodes.Status429TooManyRequests,
                    title: "Se han pedido demasiados códigos para ese correo.",
                    // También en el cuerpo: la app está en otra dirección, y el navegador no le deja leer esa cabecera.
                    extensions: new Dictionary<string, object?> { ["esperaSegundos"] = segundos });

            default:
                return TypedResults.Problem(
                    statusCode: StatusCodes.Status503ServiceUnavailable, title: "Ahora mismo no se pueden mandar correos.");
        }
    }

    private static async Task<Results<Ok<SesionAbierta>, ProblemHttpResult>> Entrar(
        SolicitudEntrar solicitud, [FromServices] EntrarConCorreo entrar, CancellationToken cancelacion)
    {
        var resultado = await entrar.EntrarAsync(
            new Correo(solicitud.Correo), solicitud.Peticion, solicitud.Codigo, solicitud.Permiso, solicitud.Dispositivo, cancelacion);

        return resultado switch
        {
            ResultadoEntrar.Dentro dentro => TypedResults.Ok(new SesionAbierta(dentro.Llave, dentro.CuentaNueva)),
            ResultadoEntrar.Fuera fuera => TypedResults.Problem(
                statusCode: StatusCodes.Status422UnprocessableEntity,
                title: "Ese código no sirve.",
                extensions: new Dictionary<string, object?> { ["motivo"] = fuera.Motivo, ["intentosQueQuedan"] = fuera.IntentosQueQuedan }),
            _ => throw new InvalidOperationException($"Resultado sin tratar: {resultado}"),
        };
    }
}
