using CalculoMental.Domain.Aprendizaje;
using CalculoMental.Domain.Comun;
using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Domain.Tests.Aprendizaje;

public sealed class PlanificadorMisionTests
{
    private const double Dominada = 0.97, AMedias = 0.6, SeLeResiste = 0.05;

    private static readonly DateTimeOffset Hoy = new(2026, 12, 23, 17, 0, 0, TimeSpan.Zero);
    private static readonly MotorBkt Bkt = new(new ReglasBkt());
    private static readonly PlanificadorMision Planificador = new(Bkt, new MotorAdaptativo(Bkt));

    [Fact]
    public void Mezcla_lo_dificil_lo_olvidable_y_lo_facil()
    {
        var mision = Planificar(
            Guardada(TipoReto.SumasHasta10, 1, Dominada, dias: 1),
            Guardada(TipoReto.SumasHasta10, 2, Dominada, dias: 1),
            Guardada(TipoReto.SumasHasta20, 1, Dominada, dias: 10),
            Guardada(TipoReto.Dobles, 1, Dominada, dias: 4),
            Guardada(TipoReto.Dobles, 2, Dominada, dias: 7),
            Guardada(TipoReto.SumasHasta20, 2, AMedias, dias: 1),
            Guardada(TipoReto.RestasHasta10, 1, AMedias - 0.1, dias: 1));

        Assert.Equal(PlanificadorMision.Ejercicios, mision.Count);
        Assert.Equal(4, mision.Count(e => e is { Reto: TipoReto.SumasHasta20, Nivel.Valor: 2 } or { Reto: TipoReto.RestasHasta10 }));
        Assert.Equal(3, mision.Count(e => e is { Reto: TipoReto.Dobles } or { Reto: TipoReto.SumasHasta20, Nivel.Valor: 1 }));
        Assert.Equal(3, mision.Count(e => e.Reto == TipoReto.SumasHasta10));
    }

    [Fact]
    public void Empieza_y_termina_con_algo_facil_y_no_hay_dos_dificiles_seguidos()
    {
        var mision = Planificar(
            Guardada(TipoReto.Dobles, 1, Dominada, dias: 1),
            Guardada(TipoReto.SumasHasta10, 1, AMedias, dias: 1),
            Guardada(TipoReto.SumasHasta20, 1, AMedias, dias: 1),
            Guardada(TipoReto.RestasHasta10, 1, SeLeResiste, dias: 1));

        var dificil = mision.Select(e => e.Reto != TipoReto.Dobles).ToList();

        Assert.Equal([false, false, true, false, true, false, true, false, true, false], dificil);
    }

    [Fact]
    public void De_lo_que_se_le_resiste_sale_una_sola_habilidad()
    {
        var mision = Planificar(
            Guardada(TipoReto.Dobles, 1, Dominada, dias: 1),
            Guardada(TipoReto.SumasHasta10, 1, AMedias, dias: 1),
            Guardada(TipoReto.SumasHasta20, 1, SeLeResiste, dias: 1),
            Guardada(TipoReto.RestasHasta10, 1, SeLeResiste + 0.01, dias: 1));

        Assert.DoesNotContain(mision, e => e.Reto == TipoReto.RestasHasta10);
        Assert.Equal(2, mision.Count(e => e.Reto == TipoReto.SumasHasta20));
    }

    [Fact]
    public void Si_solo_le_quedan_cosas_que_se_le_resisten_no_insiste_mas_de_dos_veces()
    {
        var mision = Planificar(
            Guardada(TipoReto.Dobles, 1, Dominada, dias: 1),
            Guardada(TipoReto.SumasHasta20, 4, SeLeResiste, dias: 1),
            Guardada(TipoReto.RestasHasta20, 4, SeLeResiste, dias: 1));

        Assert.Equal(2, mision.Count(e => e.Reto != TipoReto.Dobles));
    }

    [Fact]
    public void Lo_dominado_solo_se_repasa_como_olvidable_a_partir_del_cuarto_dia()
    {
        int Veces(double dias) => Planificar(
                Guardada(TipoReto.Dobles, 1, Dominada, dias),
                Guardada(TipoReto.SumasHasta10, 1, Dominada, dias: 0),
                Guardada(TipoReto.SumasHasta10, 2, Dominada, dias: 0),
                Guardada(TipoReto.SumasHasta10, 3, Dominada, dias: 0))
            .Count(e => e.Reto == TipoReto.Dobles);

        Assert.Equal(0, Veces(3.9));
        Assert.Equal(1, Veces(4));
    }

    [Fact]
    public void Quien_todavia_no_domina_nada_tambien_tiene_mision()
    {
        var mision = Planificar(
            Guardada(TipoReto.Dobles, 1, 0.5, dias: 1),
            Guardada(TipoReto.SumasHasta10, 1, 0.3, dias: 1),
            Guardada(TipoReto.RestasHasta10, 1, SeLeResiste, dias: 1));

        Assert.Equal(6, mision.Count(e => e.Reto == TipoReto.Dobles)); // la que mejor lleva hace de fácil
        Assert.Equal((TipoReto.Dobles, TipoReto.Dobles), (mision[0].Reto, mision[^1].Reto));
    }

    [Theory]
    [InlineData(Dominada, 1)]
    [InlineData(Dominada, 30)]
    [InlineData(AMedias, 1)]
    [InlineData(SeLeResiste, 1)]
    public void Con_una_sola_habilidad_salen_diez_ejercicios_de_ella(double dominio, double dias)
    {
        var mision = Planificar(Guardada(TipoReto.Dobles, 1, dominio, dias));

        Assert.Equal(PlanificadorMision.Ejercicios, mision.Count);
        Assert.All(mision, e => Assert.Equal((TipoReto.Dobles, 1), (e.Reto, e.Nivel.Valor)));
    }

    [Fact]
    public void No_sale_nada_de_un_reto_al_que_no_ha_jugado()
    {
        // «Hasta 50» y «hasta 100» comparten habilidad, pero solo ha visto números hasta 100.
        SkillMastery[] guardadas = [Guardada(TipoReto.SumasHasta50, 1, Dominada, dias: 1), Guardada(TipoReto.Dobles, 1, AMedias, dias: 1)];

        var mision = Planificador.Planificar([Jugado(TipoReto.SumasHasta100, 100)], guardadas, Hoy);

        Assert.All(mision, e => Assert.Equal(TipoReto.SumasHasta100, e.Reto));
    }

    [Fact]
    public void De_los_rangos_que_comparten_habilidad_sale_el_mas_pequeno_que_ha_jugado()
    {
        var mision = Planificador.Planificar(
            [Jugado(TipoReto.SumasHasta100, 100), Jugado(TipoReto.SumasHasta70, 70)],
            [Guardada(TipoReto.SumasHasta100, 1, Dominada, dias: 1)],
            Hoy);

        Assert.All(mision, e => Assert.Equal(TipoReto.SumasHasta70, e.Reto));
    }

    [Fact]
    public void El_dibujo_depende_del_dominio_de_cada_habilidad()
    {
        var mision = Planificar(
            Guardada(TipoReto.Dobles, 1, Dominada, dias: 1),
            Guardada(TipoReto.SumasHasta10, 1, 0.7, dias: 1),
            Guardada(TipoReto.SumasHasta20, 1, 0.3, dias: 1));

        NivelApoyoVisual Apoyo(TipoReto reto) => mision.First(e => e.Reto == reto).Apoyo;

        Assert.Equal(NivelApoyoVisual.Abstracto, Apoyo(TipoReto.Dobles));
        Assert.Equal(NivelApoyoVisual.Semitransparente, Apoyo(TipoReto.SumasHasta10));
        Assert.Equal(NivelApoyoVisual.Completo, Apoyo(TipoReto.SumasHasta20));
    }

    [Fact]
    public void Tiene_en_cuenta_las_respuestas_que_esperan_en_la_tablet_y_cuando_se_dieron()
    {
        // Con esos tres aciertos ya domina los dobles; y como son de hace seis días, toca repasarlos.
        SkillMastery[] guardadas =
        [
            Guardada(TipoReto.Dobles, 1, 0.6, dias: 6),
            Guardada(TipoReto.SumasHasta10, 1, Dominada, dias: 0),
            Guardada(TipoReto.SumasHasta10, 2, Dominada, dias: 0),
            Guardada(TipoReto.SumasHasta10, 3, Dominada, dias: 0),
        ];
        var rapida = new RespuestaNueva(new NivelDificultad(1), CorrectaALaPrimera: true, TimeSpan.FromSeconds(3), Hoy.AddDays(-6));

        var mision = Planificador.Planificar(
            [Jugado(TipoReto.Dobles) with { Nuevas = [rapida, rapida, rapida] }, Jugado(TipoReto.SumasHasta10)], guardadas, Hoy);

        Assert.Equal(NivelApoyoVisual.Abstracto, Assert.Single(mision, e => e.Reto == TipoReto.Dobles).Apoyo);
    }

    [Fact]
    public void Sin_nada_practicado_no_hay_mision()
    {
        Assert.Throws<ExcepcionDeDominio>(() => Planificador.Planificar([], [], Hoy));
        Assert.Throws<ExcepcionDeDominio>(() => Planificador.Planificar([Jugado(TipoReto.Dobles)], [], Hoy));
    }

    /// <summary>Con todos los retos hasta 20 jugados.</summary>
    private static IReadOnlyList<EjercicioMision> Planificar(params SkillMastery[] guardadas) =>
        Planificador.Planificar(
            [
                Jugado(TipoReto.AmigosDel10), Jugado(TipoReto.Dobles), Jugado(TipoReto.SumasHasta10),
                Jugado(TipoReto.SumasHasta20), Jugado(TipoReto.RestasHasta10), Jugado(TipoReto.RestasHasta20),
            ],
            guardadas,
            Hoy);

    private static RetoJugado Jugado(TipoReto reto, int numeroMayor = 20) => new(reto, numeroMayor, []);

    private static SkillMastery Guardada(TipoReto reto, int nivel, double dominio, double dias) =>
        Bkt.Recuperar(CatalogoHabilidades.De(reto, new NivelDificultad(nivel)), dominio, 8, Hoy.AddDays(-dias));
}
