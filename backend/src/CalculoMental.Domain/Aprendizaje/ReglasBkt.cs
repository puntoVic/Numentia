using CalculoMental.Domain.Generacion;
using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Domain.Aprendizaje;

/// <summary>
/// Valores del motor BKT; se ajustan en appsettings sin recompilar. Son un punto de partida razonado,
/// no medido: con ellos, cinco aciertos rápidos seguidos dan por dominada una habilidad nueva.
/// </summary>
public sealed record ReglasBkt
{
    /// <summary>P(L0). Baja a propósito: es más fácil subir rápido que quitarle a un niño lo que ya tenía.</summary>
    public double Inicial { get; init; } = 0.10;

    /// <summary>P(T).</summary>
    public double Aprendizaje { get; init; } = 0.05;

    /// <summary>P(S). A los 6 años se teclea mal o se distrae más de lo que parece.</summary>
    public double Descuido { get; init; } = 0.10;

    /// <summary>P(G). Aquí no es azar puro: también acierta quien sabe ese caso de memoria pero no la estrategia.</summary>
    public double Adivinar { get; init; } = 0.30;

    /// <summary>
    /// P(G) si la respuesta se elige entre dos o tres en vez de teclearla. Con el valor general, quien toca al azar
    /// subiría de nivel; con este, subir pide más aciertos seguidos.
    /// </summary>
    public double AdivinarAlElegir { get; init; } = 0.50;

    public double UmbralSemitransparente { get; init; } = 0.65;

    public double UmbralAbstracto { get; init; } = 0.85;

    /// <summary>Por encima del umbral anterior: antes de subir de nivel tiene que practicar algo sin dibujo.</summary>
    public double UmbralDominada { get; init; } = 0.95;

    /// <summary>Hasta este tiempo, un acierto cuenta entero.</summary>
    public TimeSpan TiempoRapidoHasta20 { get; init; } = TimeSpan.FromSeconds(5);

    public TimeSpan TiempoRapidoHasta100 { get; init; } = TimeSpan.FromSeconds(8);

    public TimeSpan TiempoRapidoDesde100 { get; init; } = TimeSpan.FromSeconds(12);

    /// <summary>Sus números son pequeños, pero hay que leer tres y hacer dos cuentas.</summary>
    public TimeSpan TiempoRapidoBalanza { get; init; } = TimeSpan.FromSeconds(8);

    /// <summary>Hay que leer los ejemplos, comparar lo que entra con lo que sale y hacer la cuenta.</summary>
    public TimeSpan TiempoRapidoMaquina { get; init; } = TimeSpan.FromSeconds(10);

    /// <summary>A partir de tantas veces el tiempo rápido, se entiende que ha contado con los dedos.</summary>
    public double FactorConteo { get; init; } = 2;

    /// <summary>Con menos respuestas no se baja de nivel: un solo fallo no dice nada.</summary>
    public int RespuestasParaBajar { get; init; } = 2;

    /// <summary>
    /// Si un nivel se le resiste, el anterior no estaba tan firme: su dominio queda, como mucho, aquí.
    /// Sin este tope, un solo lote bastaría para volver a subir y el niño rebotaría entre los dos.
    /// </summary>
    public double TopeDelNivelAnterior { get; init; } = 0.40;

    public TimeSpan TiempoRapido(TipoReto reto, int numeroMayor) => (reto, numeroMayor) switch
    {
        (TipoReto.Balanza, _) => TiempoRapidoBalanza,
        (TipoReto.Maquina, _) => TiempoRapidoMaquina,
        (_, <= IGeneradorReto.NumeroMayorBase) => TiempoRapidoHasta20,
        (_, <= 100) => TiempoRapidoHasta100,
        _ => TiempoRapidoDesde100,
    };
}
