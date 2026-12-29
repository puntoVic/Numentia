using CalculoMental.Domain.Aprendizaje;
using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Domain.Tests.Aprendizaje;

public sealed class CatalogoHabilidadesTests
{
    [Fact]
    public void Cada_nivel_de_cada_reto_tiene_su_propia_habilidad()
    {
        foreach (var reto in Enum.GetValues<TipoReto>())
        {
            var habilidades = Enumerable.Range(1, 5).Select(n => CatalogoHabilidades.De(reto, new NivelDificultad(n))).ToList();

            Assert.Equal(5, habilidades.Distinct().Count());
        }
    }

    [Theory]
    [InlineData(TipoReto.SumasHasta50, TipoReto.SumasHasta100, true)]
    [InlineData(TipoReto.RestasHasta500, TipoReto.RestasHasta1000, true)]
    [InlineData(TipoReto.SumasHasta100, TipoReto.SumasHasta200, false)]
    [InlineData(TipoReto.SumasHasta20, TipoReto.SumasHasta30, false)]
    [InlineData(TipoReto.SumasHasta100, TipoReto.RestasHasta100, false)]
    [InlineData(TipoReto.PuntosRelampago, TipoReto.AmigosDel10, false)]
    [InlineData(TipoReto.Balanza, TipoReto.SumasHasta20, false)]
    [InlineData(TipoReto.Duelo, TipoReto.Balanza, false)]
    [InlineData(TipoReto.Maquina, TipoReto.SumasHasta20, false)]
    public void Solo_los_rangos_parecidos_comparten_habilidad(TipoReto uno, TipoReto otro, bool comparten)
    {
        var nivel = new NivelDificultad(3);

        Assert.Equal(comparten, CatalogoHabilidades.De(uno, nivel) == CatalogoHabilidades.De(otro, nivel));
    }

    [Theory]
    [InlineData(TipoReto.AmigosDel10, 7, Operador.Suma, 3, Estrategia.ComplementosDel10)]
    [InlineData(TipoReto.Dobles, 6, Operador.Suma, 6, Estrategia.Dobles)]
    [InlineData(TipoReto.Dobles, 7, Operador.Suma, 6, Estrategia.CasiDobles)]
    [InlineData(TipoReto.PuntosRelampago, 5, Operador.Suma, 3, Estrategia.Subitizacion)]
    [InlineData(TipoReto.Maquina, 6, Operador.Suma, 2, Estrategia.DescubrirRegla)]
    [InlineData(TipoReto.Maquina, 6, Operador.Suma, 6, Estrategia.Dobles)]
    [InlineData(TipoReto.SumasHasta10, 5, Operador.Suma, 3, Estrategia.CalculoDirecto)]
    [InlineData(TipoReto.SumasHasta20, 10, Operador.Suma, 4, Estrategia.CalculoDirecto)]
    [InlineData(TipoReto.SumasHasta20, 8, Operador.Suma, 5, Estrategia.PasarPorLaDecena)]
    [InlineData(TipoReto.RestasHasta20, 14, Operador.Resta, 4, Estrategia.CalculoDirecto)]
    [InlineData(TipoReto.RestasHasta20, 14, Operador.Resta, 6, Estrategia.PasarPorLaDecena)]
    [InlineData(TipoReto.SumasHasta100, 67, Operador.Suma, 5, Estrategia.PasarPorLaDecena)]
    [InlineData(TipoReto.SumasHasta100, 62, Operador.Suma, 20, Estrategia.CalculoDirecto)]
    [InlineData(TipoReto.SumasHasta100, 67, Operador.Suma, 25, Estrategia.DescomponerPorPartes)]
    [InlineData(TipoReto.SumasHasta1000, 670, Operador.Suma, 50, Estrategia.PasarPorLaDecena)]
    [InlineData(TipoReto.SumasHasta1000, 624, Operador.Suma, 105, Estrategia.DescomponerPorPartes)]
    [InlineData(TipoReto.RestasHasta1000, 720, Operador.Resta, 50, Estrategia.PasarPorLaDecena)]
    public void La_estrategia_sale_de_los_numeros(TipoReto reto, int a, Operador operador, int b, Estrategia esperada)
    {
        var problema = new Problema(a, operador, b, Incognita.Resultado, NivelDificultad.Inicial);

        Assert.Equal(esperada, EstrategiaEsperada.Para(reto, problema));
    }

    [Fact]
    public void En_la_balanza_se_compensa_si_hay_una_cuenta_a_cada_lado()
    {
        var dosCuentas = Problema.Suma(10, 3, NivelDificultad.Inicial, Incognita.SegundoTermino, new OtroLado(8, Operador.Suma, 5));
        var unNumero = Problema.Suma(5, 2, NivelDificultad.Inicial, Incognita.SegundoTermino);

        Assert.Equal(Estrategia.Compensacion, EstrategiaEsperada.Para(TipoReto.Balanza, dosCuentas));
        Assert.Equal(Estrategia.CalculoDirecto, EstrategiaEsperada.Para(TipoReto.Balanza, unNumero));
    }

    [Fact]
    public void En_un_duelo_se_compara_y_se_elige_entre_opciones()
    {
        var duelo = Problema.Suma(8, 6, NivelDificultad.Inicial, Incognita.Signo, new OtroLado(7, Operador.Suma, 8));

        Assert.Equal(Estrategia.Comparacion, EstrategiaEsperada.Para(TipoReto.Duelo, duelo));
        foreach (var reto in Enum.GetValues<TipoReto>())
        {
            Assert.Equal(reto == TipoReto.Duelo, CatalogoHabilidades.SeEligeEntreOpciones(CatalogoHabilidades.De(reto, NivelDificultad.Inicial)));
        }
    }
}
