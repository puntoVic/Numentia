using CalculoMental.Domain.Comun;

namespace CalculoMental.Domain.Sesiones;

/// <summary>Lo que hizo el niño ante un problema, tal como lo mide la tablet.</summary>
public sealed record Respuesta
{
    /// <param name="valor">Número que tecleó la última vez.</param>
    /// <param name="tiempo">Medido en la tablet, para que la latencia de red no lo distorsione.</param>
    /// <param name="veces">Cuántas veces respondió antes de pasar al siguiente. Hoy el juego solo permite una.</param>
    public Respuesta(int valor, TimeSpan tiempo, int veces = 1)
    {
        if (tiempo < TimeSpan.Zero)
        {
            throw new ExcepcionDeDominio("El tiempo de respuesta no puede ser negativo.");
        }

        if (veces < 1)
        {
            throw new ExcepcionDeDominio("Una respuesta se da al menos una vez.");
        }

        Valor = valor;
        Tiempo = tiempo;
        Veces = veces;
    }

    public int Valor { get; }

    public TimeSpan Tiempo { get; }

    public int Veces { get; }
}
