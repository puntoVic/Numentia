using CalculoMental.Domain.Aprendizaje;
using CalculoMental.Domain.Comun;

namespace CalculoMental.Domain.Sesiones;

/// <summary>
/// Raíz de agregado: una sesión de práctica de un único tipo de reto.
/// Se guardará como un solo documento de Cosmos DB (clave de partición = PerfilId)
/// con sus intentos embebidos: una lectura trae la sesión completa.
/// </summary>
public sealed class SesionCalculo
{
    /// <summary>Tope defensivo: una sesión real tiene 10-20 problemas; evita documentos enormes.</summary>
    public const int MaximoIntentos = 100;

    private readonly List<IntentoCalculo> _intentos = [];

    private SesionCalculo(Guid id, Guid perfilId, TipoReto reto, NivelDificultad nivelInicial, DateTimeOffset iniciadaEn)
    {
        Id = id;
        PerfilId = perfilId;
        Reto = reto;
        NivelInicial = nivelInicial;
        IniciadaEn = iniciadaEn;
        Estado = EstadoSesion.EnCurso;
    }

    public Guid Id { get; }

    public Guid PerfilId { get; }

    public TipoReto Reto { get; }

    public NivelDificultad NivelInicial { get; }

    public DateTimeOffset IniciadaEn { get; }

    public DateTimeOffset? FinalizadaEn { get; private set; }

    public EstadoSesion Estado { get; private set; }

    /// <summary>Solo existe cuando la sesión se ha cerrado con al menos una respuesta.</summary>
    public Metrica? Metrica { get; private set; }

    public IReadOnlyList<IntentoCalculo> Intentos => _intentos.AsReadOnly();

    /// <summary>Aciertos seguidos más recientes; el motor adaptativo la usará para subir de nivel.</summary>
    public int RachaActual
    {
        get
        {
            var racha = 0;
            for (var i = _intentos.Count - 1; i >= 0 && _intentos[i].EsCorrecto; i--)
            {
                racha++;
            }

            return racha;
        }
    }

    public static SesionCalculo Iniciar(Guid perfilId, TipoReto reto, NivelDificultad nivelInicial, DateTimeOffset ahora)
    {
        ArgumentNullException.ThrowIfNull(nivelInicial);

        if (perfilId == Guid.Empty)
        {
            throw new ExcepcionDeDominio("La sesión debe pertenecer a un perfil.");
        }

        if (!Enum.IsDefined(reto))
        {
            throw new ExcepcionDeDominio($"El reto '{reto}' no existe.");
        }

        // GUID v7: ordenado por tiempo, así las sesiones salen cronológicas sin índice extra.
        return new SesionCalculo(Guid.CreateVersion7(ahora), perfilId, reto, nivelInicial, ahora);
    }

    /// <param name="problema">Problema que se le planteó.</param>
    /// <param name="estrategia">Camino mental para el que se generó.</param>
    /// <param name="apoyo">Ayuda dibujada que tenía delante.</param>
    /// <param name="respuesta">Lo que hizo el niño.</param>
    /// <param name="dominio">Estado de la habilidad con esta respuesta ya contada por el motor BKT.</param>
    /// <param name="ahora">Momento en que se registra.</param>
    public IntentoCalculo RegistrarIntento(
        Problema problema,
        Estrategia estrategia,
        NivelApoyoVisual apoyo,
        Respuesta respuesta,
        SkillMastery dominio,
        DateTimeOffset ahora)
    {
        ArgumentNullException.ThrowIfNull(problema);
        ArgumentNullException.ThrowIfNull(respuesta);
        ArgumentNullException.ThrowIfNull(dominio);
        AsegurarEnCurso();

        if (!Enum.IsDefined(estrategia) || !Enum.IsDefined(apoyo))
        {
            throw new ExcepcionDeDominio("Estrategia o apoyo visual no válidos.");
        }

        if (dominio.Respuestas == 0)
        {
            throw new ExcepcionDeDominio("El dominio debe incluir ya esta respuesta.");
        }

        if (_intentos.Count >= MaximoIntentos)
        {
            throw new ExcepcionDeDominio($"Una sesión admite como máximo {MaximoIntentos} respuestas.");
        }

        var intento = new IntentoCalculo(
            _intentos.Count + 1, problema, dominio.SkillId, estrategia, apoyo, respuesta, dominio.Dominio, ahora);
        _intentos.Add(intento);
        return intento;
    }

    public Metrica Finalizar(DateTimeOffset ahora)
    {
        AsegurarEnCurso();

        if (_intentos.Count == 0)
        {
            throw new ExcepcionDeDominio("No se puede completar una sesión sin respuestas; usa Abandonar.");
        }

        Cerrar(EstadoSesion.Completada, ahora);
        return Metrica!;
    }

    /// <summary>
    /// El niño sale a mitad de sesión. Lo que respondió se conserva: también informa al motor adaptativo.
    /// </summary>
    public void Abandonar(DateTimeOffset ahora)
    {
        AsegurarEnCurso();
        Cerrar(EstadoSesion.Abandonada, ahora);
    }

    private void Cerrar(EstadoSesion estadoFinal, DateTimeOffset ahora)
    {
        Estado = estadoFinal;
        FinalizadaEn = ahora;
        Metrica = _intentos.Count > 0 ? Metrica.Calcular(_intentos, ahora - IniciadaEn) : null;
    }

    private void AsegurarEnCurso()
    {
        if (Estado != EstadoSesion.EnCurso)
        {
            throw new ExcepcionDeDominio($"La sesión ya está cerrada ({Estado}).");
        }
    }
}
