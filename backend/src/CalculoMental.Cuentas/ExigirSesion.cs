using CalculoMental.Application.Cuentas;

namespace CalculoMental.Cuentas;

/// <summary>Deja pasar solo con una sesión que valga, y deja apuntado de quién es.</summary>
internal sealed class ExigirSesion(MiCuenta cuentas) : IEndpointFilter
{
    private const string Esquema = "Bearer ";

    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var http = context.HttpContext;
        var cabecera = http.Request.Headers.Authorization.ToString();
        var llave = cabecera.StartsWith(Esquema, StringComparison.OrdinalIgnoreCase) ? cabecera[Esquema.Length..] : null;
        if (await cuentas.ComprobarAsync(llave, http.RequestAborted) is not { } comprobada)
        {
            return NoVale(http);
        }

        http.Features.Set(new SesionEnCurso(comprobada.Familia, comprobada.Sesion));
        return await next(context);
    }

    /// <summary>No dice por qué: ni si existió, ni si caducó, ni si se borró la cuenta.</summary>
    public static IResult NoVale(HttpContext http)
    {
        http.Response.Headers.WWWAuthenticate = "Bearer";
        return TypedResults.Problem(statusCode: StatusCodes.Status401Unauthorized, title: "Hay que volver a entrar.");
    }
}

/// <summary>Quién hace la petición. Es la única forma de saber la familia: nunca se lee de lo que manda.</summary>
internal sealed record SesionEnCurso(string Familia, string Id)
{
    public static SesionEnCurso De(HttpContext http) =>
        http.Features.Get<SesionEnCurso>() ?? throw new InvalidOperationException("Esta ruta no exige una sesión.");
}
