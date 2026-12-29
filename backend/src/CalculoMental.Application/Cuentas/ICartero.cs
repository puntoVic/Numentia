using CalculoMental.Domain.Cuentas;

namespace CalculoMental.Application.Cuentas;

public interface ICartero
{
    /// <exception cref="CorreoNoEnviadoException">El servicio de correo no lo ha aceptado.</exception>
    Task EnviarCodigoAsync(Correo para, string codigo, CancellationToken cancelacion);
}

public sealed class CorreoNoEnviadoException(string mensaje, Exception causa) : Exception(mensaje, causa);
