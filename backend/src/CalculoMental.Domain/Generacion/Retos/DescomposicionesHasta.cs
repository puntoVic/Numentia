using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Domain.Generacion.Retos;

/// <summary>
/// Un total y una de sus partes, para los rangos de 30 a 1000. La misma pareja sirve para sumar
/// (67 + 25 = 92) y para restar (92 - 25 = 67): «llevar» en una es «pedir prestado» en la otra.
/// El total está siempre en la mitad alta del rango: «hasta 1000» no propone 3 + 4.
/// <list type="number">
/// <item>Una cifra, sin llevar → <c>62 + 5</c>; desde 200, decenas → <c>620 + 50</c></item>
/// <item>Una cifra, llevando → <c>67 + 5</c>, <c>670 + 50</c></item>
/// <item>Decenas o centenas exactas → <c>62 + 20</c>, <c>620 + 200</c></item>
/// <item>Dos números, sin llevar → <c>62 + 25</c>, <c>624 + 135</c></item>
/// <item>Dos números, llevando → <c>67 + 25</c>, <c>667 + 258</c></item>
/// </list>
/// </summary>
internal sealed class DescomposicionesHasta
{
    private readonly int _hasta;

    /// <summary>En los dos primeros niveles se cuenta de uno en uno (62 + 5) o de diez en diez (620 + 50).</summary>
    private readonly int _unidad;

    /// <summary>En el nivel 3 se suman decenas exactas (124 + 30) o, desde 500, centenas (620 + 200): hasta 200 solo habría una.</summary>
    private readonly int _redondo;

    public DescomposicionesHasta(int hasta)
    {
        ArgumentOutOfRangeException.ThrowIfLessThan(hasta, 30);
        ArgumentOutOfRangeException.ThrowIfGreaterThan(hasta, Problema.ValorMaximo);

        _hasta = hasta;
        _unidad = hasta >= 200 ? 10 : 1;
        _redondo = hasta >= 500 ? 100 : 10;
    }

    public (int Total, int Parte) Elegir(NivelDificultad nivel, Random azar)
    {
        var paso = nivel.Valor switch { <= 2 => _unidad, 3 => _redondo / 10, _ => 1 };
        var totales = Enumerable.Range(0, _hasta + 1).Where(t => t % paso == 0 && t * 2 >= _hasta).ToArray();
        azar.Shuffle(totales);

        // No todos los totales sirven en todos los niveles (a 60 no se llega sumando sin llevar): se prueba el siguiente.
        foreach (var total in totales)
        {
            var partes = Enumerable.Range(1, total - 1).Where(parte => Sirve(total, parte, nivel.Valor)).ToArray();
            if (partes.Length > 0)
            {
                return (total, azar.Elegir<int>(partes));
            }
        }

        throw new InvalidOperationException($"Ninguna pareja cumple el nivel {nivel} hasta {_hasta}.");
    }

    private bool Sirve(int total, int parte, int nivel)
    {
        var resto = total - parte;

        // En los niveles 4 y 5 los dos números son de verdad «grandes» para su rango.
        var minimo = total >= 300 ? 101 : nivel == 4 || total >= 40 ? 11 : 2;
        var ambosGrandes = parte >= minimo && resto >= minimo;

        return nivel switch
        {
            1 => EsUnaCifra(parte) && !Lleva(total, parte, _unidad),
            2 => EsUnaCifra(parte) && Lleva(total, parte, _unidad),
            3 => parte % _redondo == 0,
            4 => ambosGrandes && parte % 10 != 0 && resto % 10 != 0
                && !Lleva(total, parte, 1) && !Lleva(total, parte, 10) && !Lleva(total, parte, 100),
            _ => ambosGrandes && Lleva(total, parte, 1),
        };
    }

    private bool EsUnaCifra(int parte) => parte % _unidad == 0 && parte / _unidad <= 9;

    /// <summary>Al sumar la parte en esa posición (1, 10 o 100) se pasa de 9: la cifra del total queda por debajo.</summary>
    private static bool Lleva(int total, int parte, int posicion) => parte / posicion % 10 > total / posicion % 10;
}
