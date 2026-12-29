using CalculoMental.Domain.Sesiones;
using Cuenta = CalculoMental.Domain.Sesiones.OtroLado;

namespace CalculoMental.Domain.Generacion.Retos;

/// <summary>
/// Duelo de cantidades: tocar la carta que vale más.
/// <list type="number">
/// <item>Dos nubes de puntos → <c>8 ? 14</c></item>
/// <item>Dos números de dos cifras → <c>47 ? 62</c></item>
/// <item>Una suma y un número → <c>8 + 5 ? 11</c></item>
/// <item>Dos sumas, a menudo sin tener que calcularlas → <c>8 + 6 ? 7 + 8</c></item>
/// <item>Con restas → <c>15 - 7 ? 4 + 5</c></item>
/// </list>
/// Con dos cartas es fácil acertar sin saber: tocar siempre donde está el número más grande a la vista serviría casi
/// siempre. Por eso, desde el nivel 2, muchos ejercicios se eligen para que ese atajo falle.
/// </summary>
public sealed class DueloGenerador : IGeneradorReto
{
    public TipoReto Reto => TipoReto.Duelo;

    public int NumeroMayor => 100;

    public Problema Generar(NivelDificultad nivel, Random azar)
    {
        ArgumentNullException.ThrowIfNull(nivel);
        ArgumentNullException.ThrowIfNull(azar);

        var (una, otra) = nivel.Valor switch
        {
            1 => Puntos(azar),
            2 => DosCifras(azar),
            3 => SumaYNumero(azar),
            4 => DosSumas(azar),
            _ => ConRestas(azar),
        };

        // Que gane una u otra no depende del lado en el que sale.
        if (azar.CaraOCruz())
        {
            (una, otra) = (otra, una);
        }

        return new Problema(una.A, una.Operador, una.B, Incognita.Signo, nivel, otra);
    }

    /// <summary>De 5 a 20 puntos. Donde hay más hay, como poco, un tercio más: se ve sin contar.</summary>
    private static (Cuenta, Cuenta) Puntos(Random azar)
    {
        while (true)
        {
            var (pocos, muchos) = (azar.Next(5, 21), azar.Next(5, 21));
            if (pocos * 4 <= muchos * 3 && pocos * 20 >= muchos * 9)
            {
                return (Numero(pocos), Numero(muchos));
            }
        }
    }

    /// <summary>
    /// La mitad engaña a quien mira las cifras sueltas: en 47 y 62, la mayor es el 7. En un cuarto empatan las decenas.
    /// </summary>
    private static (Cuenta, Cuenta) DosCifras(Random azar)
    {
        var engana = azar.CaraOCruz();
        var mismaDecena = !engana && azar.CaraOCruz();
        while (true)
        {
            var (menor, mayor) = (azar.Next(11, 100), azar.Next(11, 100));
            if (menor >= mayor || menor % 10 == 0 || mayor % 10 == 0)
            {
                continue;
            }

            var empatan = menor / 10 == mayor / 10;
            if (mismaDecena ? empatan : !empatan && (engana ? CifraMayor(menor) > CifraMayor(mayor) : CifraMayor(menor) < CifraMayor(mayor)))
            {
                return (Numero(menor), Numero(mayor));
            }
        }
    }

    private static (Cuenta, Cuenta) SumaYNumero(Random azar)
    {
        var distancia = TocaEmpate(azar) ? 0 : azar.Next(1, 5) * azar.Elegir(-1, 1);
        while (true)
        {
            var suma = Suma(azar, desde: 2);
            if (suma.Valor >= 8 && suma.Valor + distancia <= IGeneradorReto.NumeroMayorBase)
            {
                return (suma, Numero(suma.Valor + distancia));
            }
        }
    }

    /// <summary>
    /// Cuatro clases, según lo que hay que mirar: valen lo mismo (8 + 5 y 9 + 4), un número está en las dos (8 + 6 y 7 + 8),
    /// una gana en los dos números (9 + 7 y 8 + 6) o la que tiene el número mayor pierde (9 + 3 y 8 + 6).
    /// </summary>
    private static (Cuenta, Cuenta) DosSumas(Random azar)
    {
        var clase = TocaEmpate(azar) ? ClaseDeSumas.Iguales
            : azar.Elegir(ClaseDeSumas.UnoRepetido, ClaseDeSumas.GanaEnLosDos, ClaseDeSumas.Engana, ClaseDeSumas.Engana);
        while (true)
        {
            var (una, otra) = (Suma(azar, desde: 3), Suma(azar, desde: 3));
            if (una.Valor > 10 && otra.Valor > 10 && Math.Abs(una.Valor - otra.Valor) <= 4 && Clase(una, otra) == clase)
            {
                return (una, otra);
            }
        }
    }

    private static ClaseDeSumas? Clase(Cuenta una, Cuenta otra)
    {
        var repetido = una.A == otra.A || una.A == otra.B || una.B == otra.A || una.B == otra.B;
        var gana = Math.Sign(una.Valor - otra.Valor);
        if (gana == 0)
        {
            return repetido ? null : ClaseDeSumas.Iguales; // con un número repetido serían los mismos dos números
        }

        if (repetido)
        {
            return ClaseDeSumas.UnoRepetido;
        }

        var tieneElMayor = Math.Sign(Math.Max(una.A, una.B) - Math.Max(otra.A, otra.B));
        return tieneElMayor != gana ? ClaseDeSumas.Engana
            : Math.Sign(Math.Min(una.A, una.B) - Math.Min(otra.A, otra.B)) == gana ? ClaseDeSumas.GanaEnLosDos
            : null;
    }

    private static (Cuenta, Cuenta) ConRestas(Random azar)
    {
        var empate = TocaEmpate(azar);
        var dosRestas = azar.Next(4) == 0;
        var gana = azar.Elegir(-1, 1); // si no, la resta perdería casi siempre
        while (true)
        {
            var (resta, otra) = (Resta(azar), dosRestas ? Resta(azar) : Suma(azar, desde: 2));
            var distancia = resta.Valor - otra.Valor;
            if (empate ? distancia == 0 && resta != otra : Math.Sign(distancia) == gana && Math.Abs(distancia) <= 3)
            {
                return (resta, otra);
            }
        }
    }

    /// <summary>Uno de cada cinco vale lo mismo: menos no se practica, y más serviría para acertar sin mirar.</summary>
    private static bool TocaEmpate(Random azar) => azar.Next(5) == 0;

    private static Cuenta Numero(int n) => new(n, Operador.Suma, 0);

    private static Cuenta Suma(Random azar, int desde) => new(azar.Next(desde, 10), Operador.Suma, azar.Next(desde, 10));

    /// <summary>Una resta que pasa por la decena, como 15 - 7, y da al menos 3.</summary>
    private static Cuenta Resta(Random azar)
    {
        while (true)
        {
            var (a, b) = (azar.Next(11, 19), azar.Next(3, 10));
            if (a % 10 < b && a - b >= 3)
            {
                return new(a, Operador.Resta, b);
            }
        }
    }

    private static int CifraMayor(int n) => Math.Max(n / 10, n % 10);

    private enum ClaseDeSumas
    {
        Iguales,
        UnoRepetido,
        GanaEnLosDos,
        Engana,
    }
}
