using CalculoMental.Domain.Comun;
using CalculoMental.Domain.Generacion.Retos;
using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Domain.Generacion;

/// <summary>
/// Genera lotes de problemas en memoria delegando en el generador de cada reto.
/// Se piden lotes pequeños para que la tablet tenga siempre el siguiente problema listo,
/// sin esperar a la red entre un problema y otro.
/// </summary>
public sealed class MotorProblemas
{
    public const int MaximoPorLote = 20;

    private const int ReintentosAntiRepeticion = 20;

    private readonly Dictionary<TipoReto, IGeneradorReto> _generadores;

    public MotorProblemas(IEnumerable<IGeneradorReto> generadores)
    {
        ArgumentNullException.ThrowIfNull(generadores);

        _generadores = generadores.ToDictionary(g => g.Reto);

        var sinGenerador = Enum.GetValues<TipoReto>().Where(r => !_generadores.ContainsKey(r)).ToList();
        if (sinGenerador.Count > 0)
        {
            throw new InvalidOperationException($"Faltan generadores para: {string.Join(", ", sinGenerador)}.");
        }
    }

    public static MotorProblemas ConTodosLosRetos() => new(
    [
        new AmigosDel10Generador(),
        new DoblesGenerador(),
        new SumasHasta10Generador(),
        new SumasHasta20Generador(),
        new SumasHastaGenerador(TipoReto.SumasHasta30, 30),
        new SumasHastaGenerador(TipoReto.SumasHasta40, 40),
        new SumasHastaGenerador(TipoReto.SumasHasta50, 50),
        new SumasHastaGenerador(TipoReto.SumasHasta70, 70),
        new SumasHastaGenerador(TipoReto.SumasHasta100, 100),
        new SumasHastaGenerador(TipoReto.SumasHasta200, 200),
        new SumasHastaGenerador(TipoReto.SumasHasta500, 500),
        new SumasHastaGenerador(TipoReto.SumasHasta1000, 1000),
        new RestasHasta10Generador(),
        new RestasHasta20Generador(),
        new RestasHastaGenerador(TipoReto.RestasHasta30, 30),
        new RestasHastaGenerador(TipoReto.RestasHasta40, 40),
        new RestasHastaGenerador(TipoReto.RestasHasta50, 50),
        new RestasHastaGenerador(TipoReto.RestasHasta70, 70),
        new RestasHastaGenerador(TipoReto.RestasHasta100, 100),
        new RestasHastaGenerador(TipoReto.RestasHasta200, 200),
        new RestasHastaGenerador(TipoReto.RestasHasta500, 500),
        new RestasHastaGenerador(TipoReto.RestasHasta1000, 1000),
        new PuntosRelampagoGenerador(),
        new BalanzaGenerador(),
        new DueloGenerador(),
        new MaquinaGenerador(),
    ]);

    public int NumeroMayor(TipoReto reto) => Generador(reto).NumeroMayor;

    /// <param name="evitar">
    /// Problemas que el niño acaba de ver o tiene en cola, en orden cronológico: así no se repiten
    /// de un lote al siguiente.
    /// </param>
    public IReadOnlyList<Problema> GenerarLote(
        TipoReto reto,
        NivelDificultad nivel,
        int cantidad,
        Random azar,
        IReadOnlyList<HuellaProblema>? evitar = null)
    {
        ArgumentNullException.ThrowIfNull(nivel);
        ArgumentNullException.ThrowIfNull(azar);

        if (cantidad is < 1 or > MaximoPorLote)
        {
            throw new ExcepcionDeDominio($"Un lote tiene entre 1 y {MaximoPorLote} problemas.");
        }

        var generador = Generador(reto);
        var anteriores = new List<HuellaProblema>(evitar ?? []);

        var lote = new List<Problema>(cantidad);
        for (var i = 0; i < cantidad; i++)
        {
            var problema = SiguienteSinRepetir(generador, nivel, azar, anteriores);
            lote.Add(problema);
            anteriores.Add(problema.Huella);
        }

        return lote;
    }

    private IGeneradorReto Generador(TipoReto reto) =>
        _generadores.TryGetValue(reto, out var generador)
            ? generador
            : throw new ExcepcionDeDominio($"El reto '{reto}' no existe.");

    /// <summary>
    /// Evita lo ya visto, dentro del lote o antes. En niveles con pocos hechos posibles
    /// (p. ej. dobles hasta 5) se acaba repitiendo, pero nunca dos veces seguidas ni saltándose el reparto del reto.
    /// </summary>
    private static Problema SiguienteSinRepetir(
        IGeneradorReto generador,
        NivelDificultad nivel,
        Random azar,
        List<HuellaProblema> anteriores)
    {
        var candidato = generador.Generar(nivel, azar);

        for (var i = 0; i < ReintentosAntiRepeticion && (anteriores.Contains(candidato.Huella) || !Encaja()); i++)
        {
            candidato = generador.Generar(nivel, azar);
        }

        for (var i = 0; i < ReintentosAntiRepeticion && (candidato.Huella == anteriores.LastOrDefault() || !Encaja()); i++)
        {
            candidato = generador.Generar(nivel, azar);
        }

        return candidato;

        bool Encaja() => generador.Encaja(candidato.Huella, anteriores);
    }
}
