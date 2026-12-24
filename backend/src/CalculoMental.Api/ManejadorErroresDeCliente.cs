using CalculoMental.Domain.Comun;
using Microsoft.AspNetCore.Diagnostics;

namespace CalculoMental.Api;

/// <summary>
/// Convierte los errores causados por la propia solicitud en un 400 con ProblemDetails, en vez de un 500:
/// reglas del dominio incumplidas y JSON que no se puede leer (falta "reto", reto inexistente…).
/// </summary>
internal sealed class ManejadorErroresDeCliente(IProblemDetailsService problemDetails) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        var (estado, titulo, detalle) = exception switch
        {
            ExcepcionDeDominio => (StatusCodes.Status400BadRequest, "La solicitud incumple una regla del juego.", exception.Message),
            BadHttpRequestException e => (e.StatusCode, "La solicitud no tiene el formato esperado.", e.InnerException?.Message ?? e.Message),
            _ => (0, null, null),
        };

        if (titulo is null)
        {
            return false;
        }

        httpContext.Response.StatusCode = estado;
        return await problemDetails.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext,
            Exception = exception,
            ProblemDetails = { Status = estado, Title = titulo, Detail = detalle },
        });
    }
}
