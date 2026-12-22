using CalculoMental.Domain.Comun;

namespace CalculoMental.Domain.Sesiones;

/// <summary>
/// Resumen inmutable del rendimiento en una sesión. Se calcula una sola vez al cerrarla
/// y se guarda junto a ella, para que el panel de progreso no tenga que recalcular nada.
/// </summary>
public sealed record Metrica(
    int TotalProblemas,
    int Aciertos,
    int RachaMaxima,
    TimeSpan TiempoMedioRespuesta,
    TimeSpan Duracion)
{
    public int Errores => TotalProblemas - Aciertos;

    /// <summary>Proporción de aciertos, de 0 a 1.</summary>
    public double Precision => TotalProblemas == 0 ? 0 : (double)Aciertos / TotalProblemas;

    /// <summary>Ritmo de la sesión: con él se ve si gana agilidad semana a semana.</summary>
    public double ProblemasPorMinuto => Duracion.TotalMinutes <= 0 ? 0 : TotalProblemas / Duracion.TotalMinutes;

    /// <summary>
    /// Recompensa que ve el niño. Terminar la sesión siempre da al menos una estrella:
    /// a los 6 años se premia el esfuerzo, no solo el acierto.
    /// </summary>
    public int Estrellas => Precision switch
    {
        >= 0.9 => 3,
        >= 0.7 => 2,
        _ => 1,
    };

    public static Metrica Calcular(IReadOnlyCollection<IntentoCalculo> intentos, TimeSpan duracion)
    {
        ArgumentNullException.ThrowIfNull(intentos);

        if (intentos.Count == 0)
        {
            throw new ExcepcionDeDominio("No hay respuestas con las que calcular la métrica.");
        }

        int aciertos = 0, racha = 0, rachaMaxima = 0;
        long ticksRespuesta = 0;

        foreach (var intento in intentos)
        {
            ticksRespuesta += intento.Respuesta.Tiempo.Ticks;

            if (intento.EsCorrecto)
            {
                aciertos++;
                rachaMaxima = Math.Max(rachaMaxima, ++racha);
            }
            else
            {
                racha = 0;
            }
        }

        return new Metrica(
            TotalProblemas: intentos.Count,
            Aciertos: aciertos,
            RachaMaxima: rachaMaxima,
            TiempoMedioRespuesta: TimeSpan.FromTicks(ticksRespuesta / intentos.Count),
            Duracion: duracion);
    }
}
