using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Domain.Generacion.Retos;

/// <summary>
/// La balanza: escribir el número que falta para que los dos lados pesen igual. Lo que gana un número lo pierde el otro.
/// <list type="number">
/// <item>Un número y una suma → <c>7 = 5 + ?</c></item>
/// <item>Dos sumas hasta 10 → <c>4 + 3 = 5 + ?</c>, a veces con los mismos números cambiados de sitio</item>
/// <item>Llegar a 10 → <c>8 + 5 = 10 + ?</c></item>
/// <item>Uno más en un lado y uno menos en el otro → <c>9 + 6 = ? + 7</c></item>
/// <item>Mezcla hasta 20 → <c>9 + 4 = ? + 5</c></item>
/// </list>
/// Los números, también la respuesta, van siempre del 1 al 10: en cada uno cabe un marco de 10. En qué plato se dibuja
/// cada lado lo decide la tablet.
/// </summary>
public sealed class BalanzaGenerador : IGeneradorReto
{
    public TipoReto Reto => TipoReto.Balanza;

    public Problema Generar(NivelDificultad nivel, Random azar)
    {
        ArgumentNullException.ThrowIfNull(nivel);
        ArgumentNullException.ThrowIfNull(azar);

        switch (nivel.Valor)
        {
            case 1:
            {
                var total = azar.Next(3, 11);
                var visible = azar.Next(1, total);
                return Problema.Suma(visible, total - visible, nivel, Incognita.SegundoTermino);
            }

            case 2:
            {
                var total = azar.Next(4, 11);
                var a = azar.Next(1, total);
                int visible;
                do
                {
                    visible = azar.Next(1, total);
                }
                while (visible == a); // 4 + 3 = 4 + ? sería copiar

                return Igualar(a, total - a, visible, Incognita.SegundoTermino, nivel);
            }

            case 3:
            {
                var (a, b) = PasandoDe10(azar);
                return Igualar(a, b, visible: 10, Incognita.SegundoTermino, nivel);
            }

            case 4:
                return UnoMasUnoMenos(nivel, azar);

            default:
                return Mezcla(nivel, azar);
        }
    }

    private static Problema UnoMasUnoMenos(NivelDificultad nivel, Random azar)
    {
        while (true)
        {
            var (a, b) = PasandoDe10(azar);
            var paso = azar.CaraOCruz() ? 1 : -1;
            var hueco = HuecoAlAzar(azar);
            var (visible, falta) = hueco == Incognita.SegundoTermino ? (a + paso, b - paso) : (b - paso, a + paso);

            // Con el 10 a la vista sería el nivel anterior, y 7 + 6 = 6 + ? son los mismos números.
            if (visible is >= 2 and <= 9 && falta <= 10 && a + paso != b)
            {
                return Igualar(a, b, visible, hueco, nivel);
            }
        }
    }

    private static Problema Mezcla(NivelDificultad nivel, Random azar)
    {
        while (true)
        {
            var (a, b, visible) = (azar.Next(2, 11), azar.Next(2, 11), azar.Next(2, 11));
            var falta = a + b - visible;

            if (a + b > 10 && falta is >= 2 and <= 10 && visible != a && visible != b)
            {
                return Igualar(a, b, visible, HuecoAlAzar(azar), nivel);
            }
        }
    }

    /// <summary>Dos números hasta 9 que juntos pasan de 10.</summary>
    private static (int A, int B) PasandoDe10(Random azar)
    {
        var a = azar.Next(2, 10);
        return (a, azar.Next(11 - a, 10));
    }

    private static Incognita HuecoAlAzar(Random azar) => azar.CaraOCruz() ? Incognita.PrimerTermino : Incognita.SegundoTermino;

    /// <summary>A un lado, a + b. Al otro, el número visible y el que falta para que valgan lo mismo.</summary>
    private static Problema Igualar(int a, int b, int visible, Incognita hueco, NivelDificultad nivel)
    {
        var falta = a + b - visible;
        var (primero, segundo) = hueco == Incognita.PrimerTermino ? (falta, visible) : (visible, falta);
        return Problema.Suma(primero, segundo, nivel, hueco, new OtroLado(a, Operador.Suma, b));
    }
}
