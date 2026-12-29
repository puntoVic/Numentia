using CalculoMental.Domain.Comun;
using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Domain.Tests.Sesiones;

/// <summary>Un problema con una cuenta a cada lado del «=».</summary>
public sealed class ProblemaTests
{
    private static readonly NivelDificultad Nivel = NivelDificultad.Inicial;
    private static readonly OtroLado OchoYCinco = new(8, Operador.Suma, 5);

    [Theory]
    [InlineData(Incognita.SegundoTermino, "8 + 5 = 10 + ?", 3)]
    [InlineData(Incognita.PrimerTermino, "8 + 5 = ? + 3", 10)]
    public void Se_escribe_la_cuenta_en_lugar_del_resultado(Incognita incognita, string enunciado, int respuesta)
    {
        var problema = Problema.Suma(10, 3, Nivel, incognita, OchoYCinco);

        Assert.Equal((enunciado, respuesta, 13), (problema.Enunciado, problema.RespuestaCorrecta, problema.Resultado));
    }

    [Fact]
    public void Con_otra_cuenta_al_lado_es_otro_problema()
    {
        HuellaProblema Huella(OtroLado? otro) => Problema.Suma(10, 3, Nivel, Incognita.SegundoTermino, otro).Huella;

        Assert.Equal(Huella(OchoYCinco), Huella(new OtroLado(8, Operador.Suma, 5)));
        Assert.NotEqual(Huella(OchoYCinco), Huella(new OtroLado(9, Operador.Suma, 4)));
        Assert.NotEqual(Huella(OchoYCinco), Huella(null));
    }

    [Fact]
    public void Los_dos_lados_valen_lo_mismo_y_siempre_falta_un_numero()
    {
        Assert.Throws<ExcepcionDeDominio>(() => Problema.Suma(10, 4, Nivel, Incognita.SegundoTermino, OchoYCinco));
        Assert.Throws<ExcepcionDeDominio>(() => Problema.Suma(10, 3, Nivel, Incognita.Resultado, OchoYCinco));
        Assert.Throws<ExcepcionDeDominio>(() => new OtroLado(-1, Operador.Suma, 5));
        Assert.Throws<ExcepcionDeDominio>(() => new OtroLado(5, Operador.Resta, 8));
    }

    [Theory]
    [InlineData(8, Operador.Suma, 5, 11, 0, "8 + 5 ? 11", 1)]
    [InlineData(8, Operador.Suma, 0, 14, 0, "8 ? 14", 2)]
    [InlineData(15, Operador.Resta, 7, 4, 5, "15 - 7 ? 4 + 5", 2)]
    [InlineData(8, Operador.Suma, 5, 9, 4, "8 + 5 ? 9 + 4", 0)]
    public void En_un_duelo_se_pregunta_cual_vale_mas(int a, Operador operador, int b, int c, int d, string enunciado, int respuesta)
    {
        var problema = new Problema(a, operador, b, Incognita.Signo, Nivel, new OtroLado(c, Operador.Suma, d));

        Assert.Equal((enunciado, respuesta), (problema.Enunciado, problema.RespuestaCorrecta));
    }

    [Fact]
    public void Un_duelo_necesita_dos_lados()
    {
        Assert.Throws<ExcepcionDeDominio>(() => Problema.Suma(8, 5, Nivel, Incognita.Signo));
    }
}
