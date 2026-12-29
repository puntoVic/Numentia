using CalculoMental.Domain.Cuentas;

namespace CalculoMental.Application.Cuentas;

/// <summary>Lo que puede hacer quien ya ha entrado. La familia sale siempre de su sesión, nunca de lo que pida.</summary>
public sealed class MiCuenta(ICuentasRepositorio repositorio, TimeProvider reloj)
{
    /// <summary>De quién es una sesión; nulo si no vale. De paso apunta que se sigue usando.</summary>
    public async Task<Llave?> ComprobarAsync(string? llave, CancellationToken cancelacion)
    {
        if (Llave.Leer(llave) is not { } leida || await repositorio.LeerSesionAsync(leida.Familia, leida.Sesion, cancelacion) is not { } sesion)
        {
            return null;
        }

        var ahora = reloj.GetUtcNow();
        if (!sesion.Vale(leida.Secreto, ahora))
        {
            return null;
        }

        if (sesion.HayQueRenovar(ahora))
        {
            await repositorio.RenovarAsync(leida.Familia, leida.Sesion, ahora, cancelacion);
        }

        return leida;
    }

    public async Task<(Cuenta Cuenta, IReadOnlyList<SesionDeCuenta> Sesiones)?> VerAsync(string familia, CancellationToken cancelacion)
    {
        if (await repositorio.LeerCuentaAsync(familia, cancelacion) is not { } cuenta)
        {
            return null;
        }

        var ahora = reloj.GetUtcNow();
        var sesiones = await repositorio.LeerSesionesAsync(familia, cancelacion);
        return (cuenta, [.. sesiones.Where(s => !s.Caducada(ahora)).OrderByDescending(s => s.VistaEn)]);
    }

    /// <summary>La de este dispositivo o la de otro de la misma cuenta. Si ya no estaba, no pasa nada.</summary>
    public Task CerrarSesionAsync(string familia, string sesion, CancellationToken cancelacion) =>
        repositorio.CerrarSesionAsync(familia, sesion, cancelacion);

    public Task BorrarAsync(string familia, CancellationToken cancelacion) => repositorio.BorrarFamiliaAsync(familia, cancelacion);
}
