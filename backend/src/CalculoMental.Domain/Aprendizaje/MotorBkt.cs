using CalculoMental.Domain.Generacion;

namespace CalculoMental.Domain.Aprendizaje;

/// <summary>
/// <i>Bayesian Knowledge Tracing</i> con ajuste por tiempo: tras cada respuesta, estima la probabilidad
/// de que el niño domine la habilidad. No guarda nada: recibe un estado y devuelve el siguiente.
/// </summary>
public sealed class MotorBkt
{
    private readonly ParametrosBkt _alTeclear;
    private readonly ParametrosBkt _alElegir;

    public MotorBkt(ReglasBkt reglas)
    {
        ArgumentNullException.ThrowIfNull(reglas);

        if (reglas.UmbralSemitransparente is not (> 0 and < 1)
            || reglas.UmbralAbstracto <= reglas.UmbralSemitransparente
            || reglas.UmbralDominada < reglas.UmbralAbstracto
            || reglas.UmbralDominada is not < 1
            || reglas.TiempoRapidoHasta20 <= TimeSpan.Zero
            || reglas.TiempoRapidoHasta100 <= TimeSpan.Zero
            || reglas.TiempoRapidoDesde100 <= TimeSpan.Zero
            || reglas.TiempoRapidoBalanza <= TimeSpan.Zero
            || reglas.TiempoRapidoMaquina <= TimeSpan.Zero
            || reglas.FactorConteo is not > 1
            || reglas.RespuestasParaBajar < 1
            || !(reglas.TopeDelNivelAnterior >= reglas.Inicial) // rebajar nunca deja peor que empezar
            || reglas.TopeDelNivelAnterior >= reglas.UmbralDominada)
        {
            throw new ArgumentException("Reglas del motor BKT incoherentes.", nameof(reglas));
        }

        Reglas = reglas;
        _alTeclear = new ParametrosBkt(reglas.Inicial, reglas.Aprendizaje, reglas.Descuido, reglas.Adivinar);
        _alElegir = new ParametrosBkt(reglas.Inicial, reglas.Aprendizaje, reglas.Descuido, reglas.AdivinarAlElegir);
    }

    public ReglasBkt Reglas { get; }

    public SkillMastery Iniciar(SkillId skillId) => SkillMastery.Iniciar(skillId, Parametros(skillId));

    /// <summary>Estado guardado antes. Los parámetros son siempre los de ahora: al calibrarlos, valen para todos.</summary>
    public SkillMastery Recuperar(SkillId skillId, double dominio, int respuestas, DateTimeOffset? practicadaEn) =>
        new(skillId, Parametros(skillId), dominio, respuestas, practicadaEn);

    /// <param name="estado">Dominio antes de esta respuesta.</param>
    /// <param name="acierto">Si acertó a la primera.</param>
    /// <param name="tiempo">Lo que tardó en responder, medido en la tablet.</param>
    /// <param name="rapido">Hasta cuánto se considera rápido en este reto: <see cref="ReglasBkt.TiempoRapido"/>.</param>
    /// <param name="ahora">Momento de la respuesta.</param>
    public SkillMastery Actualizar(SkillMastery estado, bool acierto, TimeSpan tiempo, TimeSpan rapido, DateTimeOffset ahora)
    {
        ArgumentNullException.ThrowIfNull(estado);

        var p = estado.Parametros;
        var conteo = acierto ? SospechaDeConteo(tiempo, rapido) : 0;

        // Acertar contando con los dedos es igual de probable con dominio que sin él, así que no informa:
        // P(G) sube hasta igualar a 1 - P(S) según crece la sospecha, y el acierto pierde peso poco a poco.
        var adivinar = p.Adivinar + (conteo * (1 - p.Descuido - p.Adivinar));
        var (siDomina, siNoDomina) = acierto ? (1 - p.Descuido, adivinar) : (p.Descuido, 1 - p.Adivinar);

        var evidencia = (estado.Dominio * siDomina) + ((1 - estado.Dominio) * siNoDomina);
        var trasResponder = evidencia > 0 ? estado.Dominio * siDomina / evidencia : estado.Dominio;

        // Contar tampoco enseña la estrategia. Fallar sí enseña algo: tras el fallo se le dibuja.
        var aprendizaje = p.Aprendizaje * (1 - conteo);
        var dominio = trasResponder + ((1 - trasResponder) * aprendizaje);

        return estado.TrasRespuesta(Math.Clamp(dominio, 0, 1), ahora);
    }

    public bool EstaDominada(SkillMastery estado)
    {
        ArgumentNullException.ThrowIfNull(estado);
        return estado.Dominio >= Reglas.UmbralDominada;
    }

    /// <summary>Le va peor que a quien empieza, y no por un fallo suelto.</summary>
    public bool SeLeResiste(SkillMastery estado)
    {
        ArgumentNullException.ThrowIfNull(estado);
        return estado.Respuestas >= Reglas.RespuestasParaBajar && estado.Dominio < estado.Parametros.Inicial;
    }

    /// <summary>El dibujo se retira según crece el dominio. Con números que no caben en dos marcos de 10, no hay dibujo.</summary>
    public NivelApoyoVisual Apoyo(SkillMastery estado, int numeroMayor)
    {
        ArgumentNullException.ThrowIfNull(estado);

        if (numeroMayor > IGeneradorReto.NumeroMayorBase || estado.Dominio >= Reglas.UmbralAbstracto)
        {
            return NivelApoyoVisual.Abstracto;
        }

        return estado.Dominio >= Reglas.UmbralSemitransparente ? NivelApoyoVisual.Semitransparente : NivelApoyoVisual.Completo;
    }

    private ParametrosBkt Parametros(SkillId skillId) =>
        CatalogoHabilidades.SeEligeEntreOpciones(skillId) ? _alElegir : _alTeclear;

    /// <summary>0 si respondió rápido, 1 si tardó lo que se tarda contando, y proporcional en medio.</summary>
    private double SospechaDeConteo(TimeSpan tiempo, TimeSpan rapido) =>
        Math.Clamp(((tiempo / rapido) - 1) / (Reglas.FactorConteo - 1), 0, 1);
}
