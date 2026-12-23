using CalculoMental.Domain.Aprendizaje;
using CalculoMental.Domain.Comun;

namespace CalculoMental.Domain.Tests.Aprendizaje;

public sealed class SkillMasteryTests
{
    private static readonly DateTimeOffset T0 = new(2026, 12, 22, 17, 0, 0, TimeSpan.Zero);
    private static readonly SkillId Habilidad = new("pasar-decena-suma");
    private static readonly ParametrosBkt Parametros = new(inicial: 0.2, aprendizaje: 0.15, descuido: 0.1, adivinar: 0.05);

    [Fact]
    public void Una_habilidad_nueva_empieza_en_su_probabilidad_inicial()
    {
        var nueva = SkillMastery.Iniciar(Habilidad, Parametros);

        Assert.Equal(0.2, nueva.Dominio);
        Assert.Equal(0, nueva.Respuestas);
        Assert.Null(nueva.PracticadaEn);
    }

    [Fact]
    public void Cada_respuesta_da_un_estado_nuevo_y_no_toca_el_anterior()
    {
        var antes = SkillMastery.Iniciar(Habilidad, Parametros);

        var despues = antes.TrasRespuesta(0.45, T0);

        Assert.Equal((0.45, 1, T0), (despues.Dominio, despues.Respuestas, despues.PracticadaEn));
        Assert.Equal((0.2, 0), (antes.Dominio, antes.Respuestas));
        Assert.Equal(Parametros, despues.Parametros);
    }

    [Theory]
    [InlineData(-0.01)]
    [InlineData(1.01)]
    [InlineData(double.NaN)]
    public void El_dominio_es_una_probabilidad(double dominio)
    {
        var nueva = SkillMastery.Iniciar(Habilidad, Parametros);

        Assert.Throws<ExcepcionDeDominio>(() => nueva.TrasRespuesta(dominio, T0));
    }

    [Fact]
    public void No_se_reconstruye_un_estado_incoherente()
    {
        Assert.Throws<ExcepcionDeDominio>(() => new SkillMastery(Habilidad, Parametros, 0.5, respuestas: 3, practicadaEn: null));
        Assert.Throws<ExcepcionDeDominio>(() => new SkillMastery(Habilidad, Parametros, 0.5, respuestas: 0, practicadaEn: T0));
    }

    [Theory]
    [InlineData(1.2, 0.1, 0.1, 0.1)]
    [InlineData(0.2, -0.1, 0.1, 0.1)]
    [InlineData(0.2, 0.1, double.NaN, 0.1)]
    [InlineData(0.2, 0.1, 0.5, 0.5)] // acertar ya no sería señal de dominio
    public void Rechaza_parametros_imposibles(double inicial, double aprendizaje, double descuido, double adivinar)
    {
        Assert.Throws<ExcepcionDeDominio>(() => new ParametrosBkt(inicial, aprendizaje, descuido, adivinar));
    }

    [Theory]
    [InlineData("")]
    [InlineData("Pasar decena")]
    [InlineData("-suma")]
    [InlineData("suma-")]
    [InlineData("subitización")]
    [InlineData("suma\n")]
    [InlineData(null)]
    public void El_identificador_solo_admite_un_formato(string? valor)
    {
        Assert.Throws<ExcepcionDeDominio>(() => new SkillId(valor!));
    }

    [Fact]
    public void Dos_identificadores_iguales_son_la_misma_habilidad()
    {
        Assert.Equal(Habilidad, new SkillId("pasar-decena-suma"));
        Assert.Throws<ExcepcionDeDominio>(() => new SkillId(new string('a', SkillId.LongitudMaxima + 1)));
    }
}
