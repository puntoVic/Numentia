using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Domain.Generacion.Retos;

/// <summary>
/// La máquina misteriosa: descubrir qué les hace a los números viendo unos cuantos ejemplos. La cuenta no se enseña.
/// <list type="number">
/// <item>Suma o quita 1 o 2 → entra 6 y sale 8: <c>6 + 2 = ?</c></item>
/// <item>Suma o quita de 3 a 5, hasta 10 → <c>9 - 4 = ?</c></item>
/// <item>¿Qué entró?, con cambios de 1 a 3 → <c>? + 3 = 8</c></item>
/// <item>Hasta 20 → <c>8 + 5 = ?</c>, <c>7 + 10 = ?</c></item>
/// <item>Mezcla hasta 20, con el doble → <c>6 + 6 = ?</c></item>
/// </list>
/// Dos números iguales son siempre «el doble»: una máquina que suma 4 nunca pregunta por el 4. Los ejemplos los pone
/// la tablet.
/// </summary>
public sealed class MaquinaGenerador : IGeneradorReto
{
    public TipoReto Reto => TipoReto.Maquina;

    public Problema Generar(NivelDificultad nivel, Random azar)
    {
        ArgumentNullException.ThrowIfNull(nivel);
        ArgumentNullException.ThrowIfNull(azar);

        return nivel.Valor switch
        {
            1 => Regla(nivel, azar, Incognita.Resultado, hasta: 10, 1, 2),
            2 => Regla(nivel, azar, Incognita.Resultado, hasta: 10, 3, 4, 5),
            3 => Regla(nivel, azar, Incognita.PrimerTermino, hasta: 10, 1, 2, 3),
            4 => Regla(nivel, azar, Incognita.Resultado, hasta: 20, 2, 3, 4, 5, 10),
            _ => Mezcla(nivel, azar),
        };
    }

    /// <summary>
    /// Nunca tres seguidos hacia el mismo lado, ni más de tres de cada cinco. Quien ve cuánto cambia el número pero
    /// siempre se lo suma acierta la mitad: sin repartir, encadenaría aciertos de sobra para subir de nivel sin fijarse
    /// en lo que hace la máquina.
    /// </summary>
    public bool Encaja(HuellaProblema candidato, IReadOnlyList<HuellaProblema> anteriores)
    {
        ArgumentNullException.ThrowIfNull(anteriores);

        var mismoLado = anteriores.TakeLast(4).Select(p => Sube(p) == Sube(candidato)).ToList();
        return mismoLado is not [.., true, true] && mismoLado.Count(mismo => mismo) < 3;
    }

    /// <summary>Si la respuesta es mayor que el número que se ve: 6 + 2 = ? sube, y para saber qué entró en ? + 3 = 8 hay que bajar.</summary>
    private static bool Sube(HuellaProblema p) => (p.Operador == Operador.Suma) == (p.Incognita == Incognita.Resultado);

    /// <summary>Una de cada cuatro, el doble. Las demás, a medias entre qué entró y qué sale.</summary>
    private static Problema Mezcla(NivelDificultad nivel, Random azar)
    {
        var clase = azar.Next(8);
        if (clase < 2)
        {
            var n = azar.Next(1, 11);
            return Problema.Suma(n, n, nivel);
        }

        return clase < 5
            ? Regla(nivel, azar, Incognita.PrimerTermino, hasta: 20, 2, 3, 4, 5, 10)
            : Regla(nivel, azar, Incognita.Resultado, hasta: 20, 6, 7, 8, 9);
    }

    /// <summary>Ningún número baja de 1 ni pasa del tope. Hasta 20, al menos uno pasa de 10: si no, sería un nivel anterior.</summary>
    private static Problema Regla(
        NivelDificultad nivel, Random azar, Incognita incognita, int hasta, params ReadOnlySpan<int> cambios)
    {
        var cambio = azar.Elegir(cambios);
        var operador = azar.CaraOCruz() ? Operador.Suma : Operador.Resta;
        while (true)
        {
            var entra = azar.Next(1, hasta + 1);
            var sale = operador == Operador.Suma ? entra + cambio : entra - cambio;
            if (entra != cambio && sale >= 1 && sale <= hasta && (hasta == 10 || Math.Max(entra, sale) > 10))
            {
                return new Problema(entra, operador, cambio, incognita, nivel);
            }
        }
    }
}
