using CalculoMental.Application.Cuentas;
using CalculoMental.Domain.Cuentas;
using Microsoft.Extensions.Logging;

namespace CalculoMental.Infrastructure.Cuentas;

/// <summary>Solo en desarrollo: enseña el código en la consola en lugar de mandarlo.</summary>
public sealed partial class CarteroDeConsola(ILogger<CarteroDeConsola> registro) : ICartero
{
    public Task EnviarCodigoAsync(Correo para, string codigo, CancellationToken cancelacion)
    {
        Codigo(registro, codigo, para.Valor);
        return Task.CompletedTask;
    }

    [LoggerMessage(LogLevel.Warning, "Código {Codigo} para {Correo}. No se ha mandado ningún correo.")]
    private static partial void Codigo(ILogger registro, string codigo, string correo);
}
