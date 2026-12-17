using CalculoMental.Domain.Comun;
using CalculoMental.Domain.Generacion.Fugaces;

namespace CalculoMental.Domain.Tests.Generacion;

public sealed class GeneradorSeriesFugacesTests
{
    private static readonly GeneradorSeriesFugaces Generador = new();

    public static TheoryData<int[]> SeriesNoValidas => new()
    {
        new[] { 3 },       // un solo número
        new[] { 3, 0 },    // el cero no es una cifra del juego
        new[] { 3, 10 },   // dos cifras
        new[] { 4, 4, 2 }, // el mismo número dos veces seguidas
    };

    [Theory]
    [InlineData(SerieFugaz.MinimoNumeros)]
    [InlineData(3)]
    [InlineData(5)]
    [InlineData(SerieFugaz.MaximoNumeros)]
    public void Genera_tantas_cifras_como_se_piden_sin_dos_iguales_seguidas(int cantidad)
    {
        var azar = new Random(cantidad);

        for (var i = 0; i < 500; i++)
        {
            var serie = Generador.Generar(cantidad, azar);

            Assert.Equal(cantidad, serie.Numeros.Count);
            Assert.All(serie.Numeros, n => Assert.InRange(n, SerieFugaz.CifraMinima, SerieFugaz.CifraMaxima));
            for (var j = 1; j < serie.Numeros.Count; j++)
            {
                Assert.NotEqual(serie.Numeros[j - 1], serie.Numeros[j]);
            }

            Assert.Equal(serie.Numeros.Sum(), serie.Suma);
        }
    }

    [Fact]
    public void Usa_todas_las_cifras_del_1_al_9()
    {
        var azar = new Random(1);

        var vistas = Enumerable.Range(0, 200).SelectMany(_ => Generador.Generar(3, azar).Numeros).ToHashSet();

        Assert.Equal(Enumerable.Range(1, 9), vistas.Order());
    }

    [Fact]
    public void Una_partida_no_repite_series()
    {
        var partida = Generador.GenerarPartida(2, GeneradorSeriesFugaces.MaximoRondas, new Random(3));

        Assert.Equal(GeneradorSeriesFugaces.MaximoRondas, partida.Count);
        Assert.Equal(partida.Count, partida.Distinct().Count());
    }

    [Fact]
    public void Con_la_misma_semilla_genera_la_misma_partida()
    {
        var primera = Generador.GenerarPartida(4, 5, new Random(9));
        var segunda = Generador.GenerarPartida(4, 5, new Random(9));

        Assert.Equal(primera, segunda);
    }

    [Theory]
    [InlineData(SerieFugaz.MinimoNumeros - 1)]
    [InlineData(SerieFugaz.MaximoNumeros + 1)]
    public void Rechaza_cantidades_fuera_de_rango(int cantidad)
    {
        Assert.Throws<ExcepcionDeDominio>(() => Generador.Generar(cantidad, new Random(1)));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(GeneradorSeriesFugaces.MaximoRondas + 1)]
    public void Rechaza_partidas_sin_rondas_o_demasiado_largas(int rondas)
    {
        Assert.Throws<ExcepcionDeDominio>(() => Generador.GenerarPartida(3, rondas, new Random(1)));
    }

    [Theory]
    [MemberData(nameof(SeriesNoValidas))]
    public void Una_serie_solo_admite_cifras_del_1_al_9_sin_repetirlas_seguidas(int[] numeros)
    {
        Assert.Throws<ExcepcionDeDominio>(() => new SerieFugaz(numeros));
    }

    [Fact]
    public void Dos_series_con_los_mismos_numeros_en_el_mismo_orden_son_iguales()
    {
        Assert.Equal(new SerieFugaz([3, 5, 2]), new SerieFugaz([3, 5, 2]));
        Assert.NotEqual(new SerieFugaz([3, 5, 2]), new SerieFugaz([2, 5, 3]));
        Assert.Equal(10, new SerieFugaz([3, 5, 2]).Suma);
    }
}
