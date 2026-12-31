using CalculoMental.Domain.Cuentas;

namespace CalculoMental.Application.Cuentas;

/// <summary>
/// Lo único que busca entre todas las familias. Va aparte de <see cref="ICuentasRepositorio"/> porque es solo para la limpieza: nada
/// de lo que se pide desde fuera debe llegar aquí.
/// </summary>
public interface ICuentasSinUsar
{
    /// <returns><c>false</c> si la de ese día ya la ha hecho, o la está haciendo, otro contenedor.</returns>
    Task<bool> EmpezarLimpiezaAsync(DateOnly dia, CancellationToken cancelacion);

    /// <summary>Las que no ha usado nadie desde entonces.</summary>
    Task<IReadOnlyList<ConVersion<Cuenta>>> BuscarSinUsarAsync(DateTimeOffset desde, CancellationToken cancelacion);

    /// <returns><c>false</c> si mientras tanto alguien la ha usado o la ha borrado: no se cambia nada.</returns>
    Task<bool> GuardarSiNadieHaVueltoAsync(Cuenta cuenta, string version, CancellationToken cancelacion);

    /// <summary>Borra todo lo de la familia, o nada.</summary>
    /// <returns><c>false</c> si mientras tanto alguien la ha usado o la ha borrado: no se borra nada.</returns>
    Task<bool> BorrarSiNadieHaVueltoAsync(string familia, string version, CancellationToken cancelacion);
}
