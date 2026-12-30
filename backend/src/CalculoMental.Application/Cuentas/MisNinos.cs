using CalculoMental.Domain.Cuentas;

namespace CalculoMental.Application.Cuentas;

public abstract record ResultadoGuardar
{
    public sealed record Guardado(int Version) : ResultadoGuardar;

    /// <summary>Otro dispositivo ha guardado desde entonces. No se cambia nada: con cuál quedarse lo decide el adulto.</summary>
    public sealed record HayOtraVersion : ResultadoGuardar;

    public sealed record NoCabenMas : ResultadoGuardar;
}

/// <summary>Guardar y traer lo de cada niño. La familia sale siempre de la sesión, nunca de lo que se pide.</summary>
public sealed class MisNinos(ICuentasRepositorio repositorio, TimeProvider reloj)
{
    /// <summary>También los quitados, para que cada dispositivo sepa que lo están.</summary>
    public Task<IReadOnlyList<ResumenDeNino>> VerAsync(string familia, CancellationToken cancelacion) =>
        repositorio.LeerNinosAsync(familia, cancelacion);

    public Task<NinoGuardado?> TraerAsync(string familia, string id, CancellationToken cancelacion) =>
        repositorio.LeerNinoAsync(familia, id, cancelacion);

    /// <param name="partiaDe">La versión que tenía el dispositivo antes de jugar; cero si en la cuenta todavía no estaba.</param>
    public async Task<ResultadoGuardar> GuardarAsync(string familia, string id, int partiaDe, Progreso progreso, CancellationToken cancelacion)
    {
        if (partiaDe == 0
            && await repositorio.LeerNinosAsync(familia, cancelacion) is { Count: >= NinoGuardado.MaximoPorCuenta } hay
            && hay.All(n => n.Id != id))
        {
            return new ResultadoGuardar.NoCabenMas();
        }

        var nino = new NinoGuardado(id, partiaDe + 1, reloj.GetUtcNow(), progreso);
        return await repositorio.GuardarNinoAsync(familia, nino, cancelacion)
            ? new ResultadoGuardar.Guardado(nino.Version)
            : new ResultadoGuardar.HayOtraVersion();
    }

    /// <returns><c>false</c> si ha jugado en otro dispositivo desde esa versión: no se quita.</returns>
    public async Task<bool> QuitarAsync(string familia, string id, int partiaDe, CancellationToken cancelacion) =>
        await repositorio.GuardarNinoAsync(familia, new(id, partiaDe + 1, reloj.GetUtcNow(), Progreso: null), cancelacion)
        || await repositorio.LeerNinoAsync(familia, id, cancelacion) is null or { Progreso: null }; // Ya no estaba.
}
