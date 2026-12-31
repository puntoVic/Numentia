using CalculoMental.Domain.Cuentas;

namespace CalculoMental.Application.Cuentas;

/// <param name="SinAvisar">Las que tocaba avisar y no se ha podido, o no cabían hoy. Se quedan para mañana.</param>
public sealed record Limpieza(int Borradas, int Avisadas, int SinAvisar);

/// <summary>Las cuentas que nadie usa: se avisa a la familia por correo y, si no vuelve, se borran con todo lo suyo.</summary>
public sealed class BorrarSinUsar(
    ICuentasSinUsar cuentas, ICuentasRepositorio repositorio, ICartero cartero, CuentasOpciones opciones, TimeProvider reloj)
{
    /// <summary>Que los avisos no dejen sin correos a quien quiere entrar, ni lleguen a Azure más de los que admite por minuto.</summary>
    public const int MaximoDeAvisos = 25;

    /// <returns>Nulo si la de hoy ya estaba hecha.</returns>
    public async Task<Limpieza?> LimpiarAsync(CancellationToken cancelacion)
    {
        var ahora = reloj.GetUtcNow();
        var hoy = DateOnly.FromDateTime(ahora.UtcDateTime);
        if (!await cuentas.EmpezarLimpiezaAsync(hoy, cancelacion))
        {
            return null;
        }

        var sinUsar = await cuentas.BuscarSinUsarAsync(ahora - (Cuenta.SinUsar - Cuenta.Preaviso), cancelacion);

        var borradas = 0;
        foreach (var (cuenta, version) in sinUsar.Where(c => c.Valor.HayQueBorrar(ahora)))
        {
            borradas += await cuentas.BorrarSiNadieHaVueltoAsync(cuenta.Familia, version, cancelacion) ? 1 : 0;
        }

        var porAvisar = sinUsar.Where(c => c.Valor.HayQueAvisar(ahora)).ToList();
        var avisadas = 0;
        foreach (var (cuenta, version) in porAvisar.Take(MaximoDeAvisos))
        {
            avisadas += await AvisarAsync(cuenta, version, ahora, hoy, cancelacion) ? 1 : 0;
        }

        return new(borradas, avisadas, porAvisar.Count - avisadas);
    }

    private async Task<bool> AvisarAsync(Cuenta cuenta, string version, DateTimeOffset ahora, DateOnly hoy, CancellationToken cancelacion)
    {
        if (!await repositorio.ContarCorreoAsync(hoy, opciones.CorreosPorDia, cancelacion))
        {
            return false;
        }

        try
        {
            await cartero.AvisarDeBorradoAsync(cuenta.Correo, cuenta.DiaDeBorrado(ahora), cancelacion);
        }
        catch (CorreoNoEnviadoException)
        {
            await repositorio.DescontarCorreoAsync(hoy, CancellationToken.None);
            return false;
        }

        // Se apunta después de mandarlo. Si se corta justo aquí llegará otro mañana, y es mejor que borrar algo sin haber avisado.
        await cuentas.GuardarSiNadieHaVueltoAsync(cuenta with { AvisadaEn = ahora }, version, cancelacion);
        return true;
    }
}
