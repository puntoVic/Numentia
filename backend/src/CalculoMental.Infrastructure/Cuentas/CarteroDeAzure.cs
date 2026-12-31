using Azure;
using Azure.Communication.Email;
using Azure.Identity;
using CalculoMental.Application.Cuentas;
using CalculoMental.Domain.Cuentas;
using Microsoft.Extensions.Logging;

namespace CalculoMental.Infrastructure.Cuentas;

/// <summary>Manda los correos con Azure Communication Services.</summary>
public sealed partial class CarteroDeAzure(EmailClient cliente, CuentasOpciones opciones, ILogger<CarteroDeAzure> registro) : ICartero
{
    public Task EnviarCodigoAsync(Correo para, string codigo, CancellationToken cancelacion) => EnviarAsync(
        para,
        new EmailContent(CorreoDelCodigo.Asunto(codigo)) { PlainText = CorreoDelCodigo.Texto(codigo), Html = CorreoDelCodigo.Html(codigo) },
        cancelacion);

    public Task AvisarDeBorradoAsync(Correo para, DateOnly dia, CancellationToken cancelacion) => EnviarAsync(
        para,
        new EmailContent(CorreoDeBorrado.Asunto(dia)) { PlainText = CorreoDeBorrado.Texto(dia), Html = CorreoDeBorrado.Html(dia) },
        cancelacion);

    private async Task EnviarAsync(Correo para, EmailContent contenido, CancellationToken cancelacion)
    {
        ArgumentNullException.ThrowIfNull(para);

        try
        {
            // Basta con que lo acepte: esperar a que lo entregue dejaría a la familia mirando la pantalla.
            await cliente.SendAsync(WaitUntil.Started, new EmailMessage(opciones.Remitente, para.Valor, contenido), cancelacion);
        }
        catch (Exception e) when (e is RequestFailedException or AuthenticationFailedException or AggregateException
            || (e is OperationCanceledException && !cancelacion.IsCancellationRequested)) // Azure no ha contestado a tiempo; no es que se haya ido quien lo pide.
        {
            // Ni a quién ni qué se le mandaba: los registros no son sitio para eso.
            var fallo = e as RequestFailedException;
            NoAceptado(registro, e.GetType().Name, fallo?.Status, fallo?.ErrorCode);
            throw new CorreoNoEnviadoException("El servicio de correo no ha aceptado el envío.", e);
        }
    }

    [LoggerMessage(LogLevel.Error, "El servicio de correo no ha aceptado un envío: {Error} {Estado} {Motivo}")]
    private static partial void NoAceptado(ILogger registro, string error, int? estado, string? motivo);
}
