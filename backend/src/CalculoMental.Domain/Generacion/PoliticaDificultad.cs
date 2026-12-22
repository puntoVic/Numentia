using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Domain.Generacion;

/// <summary>Respuesta reciente que la tablet envía para que el motor ajuste el nivel.</summary>
public sealed record ResultadoReciente(NivelDificultad Nivel, bool Correcto, TimeSpan TiempoRespuesta);

/// <summary>Umbrales de la dificultad adaptativa; se pueden ajustar en appsettings sin recompilar.</summary>
public sealed record ReglasDificultad
{
    /// <summary>Hasta aquí llegan los retos sin rango; con números mayores se da más tiempo.</summary>
    public const int NumeroMayorBase = 20;

    /// <summary>Aciertos seguidos en el nivel actual necesarios para subir.</summary>
    public int AciertosParaSubir { get; init; } = 5;

    /// <summary>Cada uno de esos aciertos debe ser así de rápido: subir exige fluidez, no solo acertar.</summary>
    public TimeSpan TiempoMaximoParaSubir { get; init; } = TimeSpan.FromSeconds(5);

    /// <summary>Lo mismo con números de más de 20: hay que calcular por partes y teclear más cifras.</summary>
    public TimeSpan TiempoMaximoHasta100 { get; init; } = TimeSpan.FromSeconds(8);

    public TimeSpan TiempoMaximoDesde100 { get; init; } = TimeSpan.FromSeconds(12);

    /// <summary>Se baja si hay <see cref="FallosParaBajar"/> fallos entre las últimas <see cref="VentanaParaBajar"/> respuestas.</summary>
    public int VentanaParaBajar { get; init; } = 3;

    public int FallosParaBajar { get; init; } = 2;

    public TimeSpan TiempoParaSubir(int numeroMayor) => numeroMayor switch
    {
        <= NumeroMayorBase => TiempoMaximoParaSubir,
        <= 100 => TiempoMaximoHasta100,
        _ => TiempoMaximoDesde100,
    };
}

/// <summary>
/// Decide el nivel del siguiente lote a partir de las respuestas recientes.
/// Solo cuentan las respuestas dadas en el nivel actual: tras un cambio de nivel se empieza
/// de cero, lo que evita que el nivel rebote arriba y abajo.
/// </summary>
public sealed class PoliticaDificultad
{
    private readonly ReglasDificultad _reglas;

    public PoliticaDificultad(ReglasDificultad reglas)
    {
        ArgumentNullException.ThrowIfNull(reglas);

        if (reglas.AciertosParaSubir < 1
            || reglas.TiempoMaximoParaSubir <= TimeSpan.Zero
            || reglas.TiempoMaximoHasta100 <= TimeSpan.Zero
            || reglas.TiempoMaximoDesde100 <= TimeSpan.Zero
            || reglas.FallosParaBajar < 1
            || reglas.VentanaParaBajar < reglas.FallosParaBajar)
        {
            throw new ArgumentException("Reglas de dificultad incoherentes.", nameof(reglas));
        }

        _reglas = reglas;
    }

    /// <param name="recientes">Respuestas en orden cronológico (la última es la más reciente).</param>
    /// <param name="numeroMayor">El número más grande del reto: de él depende el tiempo que se da.</param>
    public NivelDificultad SiguienteNivel(
        NivelDificultad actual,
        IReadOnlyList<ResultadoReciente> recientes,
        int numeroMayor = ReglasDificultad.NumeroMayorBase)
    {
        ArgumentNullException.ThrowIfNull(actual);
        ArgumentNullException.ThrowIfNull(recientes);

        var enNivelActual = recientes.Where(r => r.Nivel == actual).ToList();

        // Bajar pronto protege la motivación: a los 6 años, varios fallos seguidos frustran.
        var ultimas = enNivelActual.TakeLast(_reglas.VentanaParaBajar);
        if (ultimas.Count(r => !r.Correcto) >= _reglas.FallosParaBajar)
        {
            return actual.Bajar();
        }

        var tiempoMaximo = _reglas.TiempoParaSubir(numeroMayor);
        var candidatas = enNivelActual.TakeLast(_reglas.AciertosParaSubir).ToList();
        var dominaElNivel = candidatas.Count == _reglas.AciertosParaSubir
            && candidatas.All(r => r.Correcto && r.TiempoRespuesta <= tiempoMaximo);

        return dominaElNivel ? actual.Subir() : actual;
    }
}
