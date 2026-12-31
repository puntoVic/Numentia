using CalculoMental.Application.Cuentas;
using CalculoMental.Domain.Cuentas;
using Microsoft.Extensions.Logging;

namespace CalculoMental.Infrastructure.Cuentas;

/// <summary>Solo en desarrollo: enseña en la consola lo que habría mandado.</summary>
public sealed partial class CarteroDeConsola(ILogger<CarteroDeConsola> registro) : ICartero
{
    public Task EnviarCodigoAsync(Correo para, string codigo, CancellationToken cancelacion)
    {
        Codigo(registro, codigo, para.Valor);
        return Task.CompletedTask;
    }

    public Task AvisarDeBorradoAsync(Correo para, DateOnly dia, CancellationToken cancelacion)
    {
        Aviso(registro, para.Valor, dia);
        return Task.CompletedTask;
    }

    [LoggerMessage(LogLevel.Warning, "Código {Codigo} para {Correo}. No se ha mandado ningún correo.")]
    private static partial void Codigo(ILogger registro, string codigo, string correo);

    [LoggerMessage(LogLevel.Warning, "Aviso para {Correo}: su cuenta se borra si no entra antes del {Dia}. No se ha mandado ningún correo.")]
    private static partial void Aviso(ILogger registro, string correo, DateOnly dia);
}
