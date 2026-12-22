using CalculoMental.Domain.Aprendizaje;
using CalculoMental.Domain.Comun;
using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Domain.Tests.Sesiones;

public sealed class SesionCalculoTests
{
    private static readonly DateTimeOffset T0 = new(2026, 12, 15, 17, 0, 0, TimeSpan.Zero);
    private static readonly NivelDificultad Nivel = NivelDificultad.Inicial;

    private static readonly SkillMastery SinPractica =
        SkillMastery.Iniciar(new SkillId("complementos-10"), new ParametrosBkt(0.2, 0.15, 0.1, 0.05));

    private static readonly SkillMastery Practicada = SinPractica.TrasRespuesta(0.4, T0);

    [Fact]
    public void Finalizar_calcula_la_metrica_de_la_sesion()
    {
        var sesion = SesionCon(true, true, true, false, true, true, false, true, true, true);

        Assert.Equal(3, sesion.RachaActual);

        var metrica = sesion.Finalizar(T0.AddMinutes(1));

        Assert.Equal(EstadoSesion.Completada, sesion.Estado);
        Assert.Same(metrica, sesion.Metrica);
        Assert.Equal(10, metrica.TotalProblemas);
        Assert.Equal(8, metrica.Aciertos);
        Assert.Equal(2, metrica.Errores);
        Assert.Equal(3, metrica.RachaMaxima);
        Assert.Equal(0.8, metrica.Precision, precision: 3);
        Assert.Equal(2, metrica.Estrellas);
        Assert.Equal(10, metrica.ProblemasPorMinuto, precision: 3);
        Assert.Equal(TimeSpan.FromSeconds(3), metrica.TiempoMedioRespuesta);
    }

    [Fact]
    public void No_admite_respuestas_despues_de_cerrar()
    {
        var sesion = SesionCon(true);
        sesion.Finalizar(T0.AddMinutes(1));

        Assert.Throws<ExcepcionDeDominio>(() =>
            Registrar(sesion, new Respuesta(10, TimeSpan.FromSeconds(1)), T0.AddMinutes(2)));
    }

    [Fact]
    public void El_intento_guarda_la_telemetria_completa()
    {
        var sesion = SesionCon(true);

        var intento = sesion.RegistrarIntento(
            Problema.Suma(8, 5, Nivel),
            Estrategia.PasarPorLaDecena,
            NivelApoyoVisual.Semitransparente,
            new Respuesta(13, TimeSpan.FromMilliseconds(4200), veces: 2),
            Practicada.TrasRespuesta(0.7, T0.AddSeconds(9)),
            T0.AddSeconds(9));

        Assert.Equal(2, intento.Orden);
        Assert.Equal("complementos-10", intento.SkillId.Valor);
        Assert.Equal(Estrategia.PasarPorLaDecena, intento.EstrategiaEsperada);
        Assert.Equal(NivelApoyoVisual.Semitransparente, intento.ApoyoVisual);
        Assert.Equal(4200, intento.Respuesta.Tiempo.TotalMilliseconds);
        Assert.Equal(0.7, intento.DominioDespues);
        Assert.Equal(T0.AddSeconds(9), intento.RespondidoEn);
        Assert.True(intento.EsCorrecto);
        Assert.False(intento.EsCorrectoALaPrimera);
    }

    [Fact]
    public void No_admite_un_dominio_que_aun_no_cuenta_la_respuesta()
    {
        Assert.Throws<ExcepcionDeDominio>(() =>
            Registrar(SesionCon(), new Respuesta(7, TimeSpan.FromSeconds(1)), T0, SinPractica));
    }

    [Theory]
    [InlineData(-1, 1)]
    [InlineData(1, 0)]
    public void Una_respuesta_no_tiene_tiempo_negativo_ni_cero_veces(int segundos, int veces)
    {
        Assert.Throws<ExcepcionDeDominio>(() => new Respuesta(7, TimeSpan.FromSeconds(segundos), veces));
    }

    [Fact]
    public void No_se_completa_una_sesion_sin_respuestas()
    {
        Assert.Throws<ExcepcionDeDominio>(() => SesionCon().Finalizar(T0.AddMinutes(1)));
    }

    [Fact]
    public void Abandonar_conserva_lo_respondido()
    {
        var conRespuestas = SesionCon(true, false);
        var sinRespuestas = SesionCon();

        conRespuestas.Abandonar(T0.AddMinutes(1));
        sinRespuestas.Abandonar(T0.AddMinutes(1));

        Assert.Equal(EstadoSesion.Abandonada, conRespuestas.Estado);
        Assert.Equal(2, conRespuestas.Metrica?.TotalProblemas);
        Assert.Null(sinRespuestas.Metrica);
    }

    [Fact]
    public void El_id_es_un_guid_v7_ordenado_por_tiempo()
    {
        Assert.Equal(7, SesionCon().Id.Version);
    }

    [Theory]
    [InlineData(10, 3)]
    [InlineData(9, 3)]
    [InlineData(8, 2)]
    [InlineData(7, 2)]
    [InlineData(6, 1)]
    [InlineData(0, 1)] // terminar siempre da al menos una estrella
    public void Las_estrellas_dependen_de_la_precision(int aciertos, int estrellasEsperadas)
    {
        var metrica = new Metrica(10, aciertos, 0, TimeSpan.FromSeconds(3), TimeSpan.FromMinutes(1));

        Assert.Equal(estrellasEsperadas, metrica.Estrellas);
    }

    [Theory]
    [InlineData(7, Operador.Suma, 3, Incognita.SegundoTermino, "7 + ? = 10", 3)]
    [InlineData(14, Operador.Resta, 6, Incognita.Resultado, "14 - 6 = ?", 8)]
    [InlineData(10, Operador.Resta, 3, Incognita.PrimerTermino, "? - 3 = 7", 10)]
    public void El_enunciado_oculta_la_incognita(int a, Operador operador, int b, Incognita incognita, string enunciado, int respuesta)
    {
        var problema = new Problema(a, operador, b, incognita, Nivel);

        Assert.Equal(enunciado, problema.Enunciado);
        Assert.Equal(respuesta, problema.RespuestaCorrecta);
    }

    [Fact]
    public void No_hay_restas_con_resultado_negativo()
    {
        Assert.Throws<ExcepcionDeDominio>(() => Problema.Resta(3, 5, Nivel));
    }

    private static SesionCalculo SesionCon(params bool[] aciertos)
    {
        var sesion = SesionCalculo.Iniciar(Guid.NewGuid(), TipoReto.AmigosDel10, Nivel, T0);

        for (var i = 0; i < aciertos.Length; i++)
        {
            var problema = Problema.Suma(3, 7, Nivel, Incognita.SegundoTermino);
            var respuesta = aciertos[i] ? problema.RespuestaCorrecta : problema.RespuestaCorrecta + 1;
            Registrar(sesion, new Respuesta(respuesta, TimeSpan.FromSeconds(3)), T0.AddSeconds(5 * (i + 1)));
        }

        return sesion;
    }

    private static IntentoCalculo Registrar(
        SesionCalculo sesion, Respuesta respuesta, DateTimeOffset ahora, SkillMastery? dominio = null) =>
        sesion.RegistrarIntento(
            Problema.Suma(3, 7, Nivel, Incognita.SegundoTermino),
            Estrategia.ComplementosDel10,
            NivelApoyoVisual.Completo,
            respuesta,
            dominio ?? Practicada,
            ahora);
}
