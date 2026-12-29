using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Domain.Aprendizaje;

/// <summary>Deduce el camino mental de un problema. Coincide con la ayuda que dibuja la PWA tras un fallo.</summary>
public static class EstrategiaEsperada
{
    public static Estrategia Para(TipoReto reto, Problema problema)
    {
        ArgumentNullException.ThrowIfNull(problema);

        return reto switch
        {
            TipoReto.AmigosDel10 => Estrategia.ComplementosDel10,
            TipoReto.Dobles => problema.A == problema.B ? Estrategia.Dobles : Estrategia.CasiDobles,
            TipoReto.PuntosRelampago => Estrategia.Subitizacion,
            TipoReto.Duelo => Estrategia.Comparacion,
            TipoReto.Maquina => problema.A == problema.B ? Estrategia.Dobles : Estrategia.DescubrirRegla,
            TipoReto.Balanza when problema.OtroLado is not null => Estrategia.Compensacion,
            _ => PorSusCifras(problema),
        };
    }

    private static Estrategia PorSusCifras(Problema problema)
    {
        // Redondo es la decena, centena… siguiente al segundo número: 5 → 10, 50 → 100.
        int redondo = 10, partes = problema.B % 10 > 0 ? 1 : 0;
        for (; redondo <= problema.B; redondo *= 10)
        {
            partes += problema.B / redondo % 10 > 0 ? 1 : 0;
        }

        if (partes > 1)
        {
            return Estrategia.DescomponerPorPartes;
        }

        var sobra = problema.A % redondo;
        var hastaElRedondo = problema.Operador == Operador.Resta || sobra == 0 ? sobra : redondo - sobra;

        return hastaElRedondo > 0 && problema.B > hastaElRedondo ? Estrategia.PasarPorLaDecena : Estrategia.CalculoDirecto;
    }
}
