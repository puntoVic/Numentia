using CalculoMental.Domain.Comun;

namespace CalculoMental.Domain.Aprendizaje;

/// <summary>
/// Cuánto domina el niño una habilidad: el estado del BKT en un momento dado.
/// Es inmutable: cada respuesta produce un estado nuevo. Aquí solo se guarda y se protege; quien
/// calcula la nueva probabilidad es el motor BKT.
/// </summary>
public sealed record SkillMastery
{
    /// <summary>También sirve para reconstruir el estado guardado; para una habilidad nueva, usa <see cref="Iniciar"/>.</summary>
    public SkillMastery(SkillId skillId, ParametrosBkt parametros, double dominio, int respuestas, DateTimeOffset? practicadaEn)
    {
        ArgumentNullException.ThrowIfNull(skillId);
        ArgumentNullException.ThrowIfNull(parametros);

        if (respuestas < 0 || (respuestas == 0) != (practicadaEn is null))
        {
            throw new ExcepcionDeDominio("Una habilidad tiene fecha de práctica si, y solo si, tiene respuestas.");
        }

        SkillId = skillId;
        Parametros = parametros;
        Dominio = Probabilidad.Exigir(dominio, "P(Lt)");
        Respuestas = respuestas;
        PracticadaEn = practicadaEn;
    }

    public SkillId SkillId { get; }

    public ParametrosBkt Parametros { get; }

    /// <summary>P(Lt): probabilidad de que ya domine la habilidad, de 0 a 1.</summary>
    public double Dominio { get; }

    /// <summary>Con cuántas respuestas se ha calculado: con pocas, el dominio dice todavía poco.</summary>
    public int Respuestas { get; }

    /// <summary>Última vez que la practicó: con ella, la misión repasa lo que lleva días sin tocar.</summary>
    public DateTimeOffset? PracticadaEn { get; }

    public static SkillMastery Iniciar(SkillId skillId, ParametrosBkt parametros)
    {
        ArgumentNullException.ThrowIfNull(parametros);
        return new(skillId, parametros, parametros.Inicial, respuestas: 0, practicadaEn: null);
    }

    /// <summary>Rebaja el dominio hasta el tope, sin contar una respuesta; si ya estaba por debajo, no cambia.</summary>
    public SkillMastery ConTope(double tope) =>
        Dominio <= tope ? this : new(SkillId, Parametros, tope, Respuestas, PracticadaEn);

    public SkillMastery TrasRespuesta(double nuevoDominio, DateTimeOffset ahora) =>
        new(SkillId, Parametros, nuevoDominio, Respuestas + 1, ahora);
}
