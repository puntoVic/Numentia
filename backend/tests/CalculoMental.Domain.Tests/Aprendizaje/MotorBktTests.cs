using CalculoMental.Domain.Aprendizaje;
using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Domain.Tests.Aprendizaje;

public sealed class MotorBktTests
{
    private static readonly DateTimeOffset T0 = new(2026, 12, 22, 17, 0, 0, TimeSpan.Zero);
    private static readonly SkillId Habilidad = new("suma-20-pasar-decena");
    private static readonly SkillId Duelo = new("duelo-dos-cifras");
    private static readonly MotorBkt Motor = new(new ReglasBkt());
    private static readonly TimeSpan Rapido = Motor.Reglas.TiempoRapidoHasta20;

    [Fact]
    public void Un_acierto_rapido_aplica_la_formula_del_BKT()
    {
        // 0,10·0,90 / (0,10·0,90 + 0,90·0,30) = 0,25 → 0,25 + 0,75·0,05 = 0,2875
        Assert.Equal(0.2875, Responder(0.10, acierto: true, segundos: 3), precision: 10);
    }

    [Fact]
    public void Un_fallo_aplica_la_formula_del_BKT_sin_mirar_el_tiempo()
    {
        // 0,10·0,10 / (0,10·0,10 + 0,90·0,70) = 0,015625 → 0,015625 + 0,984375·0,05 = 0,06484375
        Assert.Equal(0.06484375, Responder(0.10, acierto: false, segundos: 3), precision: 10);
        Assert.Equal(0.06484375, Responder(0.10, acierto: false, segundos: 60), precision: 10);
    }

    [Theory]
    [InlineData(20, 10)]
    [InlineData(100, 16)]
    [InlineData(1000, 24)]
    public void Acertar_contando_con_los_dedos_no_sube_ni_baja_el_dominio(int numeroMayor, int segundos)
    {
        foreach (var dominio in new[] { 0.1, 0.5, 0.9 })
        {
            Assert.Equal(dominio, Responder(dominio, acierto: true, segundos, numeroMayor), precision: 10);
            Assert.Equal(dominio, Responder(dominio, acierto: true, segundos * 5, numeroMayor), precision: 10);
        }
    }

    [Fact]
    public void Cuanto_mas_tarda_menos_cuenta_el_acierto()
    {
        var avances = new[] { 1.0, 5, 6, 7, 8, 9, 10 }.Select(s => Responder(0.4, acierto: true, s)).ToList();

        Assert.Equal(avances[0], avances[1]); // hasta 5 s cuenta entero
        Assert.Equal(avances.OrderDescending(), avances);
        Assert.Equal(6, avances.Distinct().Count());
        Assert.Equal(0.4, avances[^1], precision: 10);
    }

    [Fact]
    public void Lo_que_es_rapido_depende_del_tamano_de_los_numeros()
    {
        Assert.True(Responder(0.4, true, 11, numeroMayor: 1000) > Responder(0.4, true, 11, numeroMayor: 100));
        Assert.True(Responder(0.4, true, 11, numeroMayor: 100) > Responder(0.4, true, 11, numeroMayor: 20));
    }

    [Fact]
    public void Donde_hay_mas_que_leer_hay_mas_tiempo()
    {
        Assert.Equal(TimeSpan.FromSeconds(8), Motor.Reglas.TiempoRapido(TipoReto.Balanza, 20));
        Assert.Equal(TimeSpan.FromSeconds(10), Motor.Reglas.TiempoRapido(TipoReto.Maquina, 20));
        Assert.Equal(TimeSpan.FromSeconds(5), Motor.Reglas.TiempoRapido(TipoReto.SumasHasta20, 20));
    }

    [Fact]
    public void Acertar_eligiendo_entre_opciones_demuestra_menos_que_tecleando()
    {
        // 0,10·0,90 / (0,10·0,90 + 0,90·0,50) = 0,1667 → 0,1667 + 0,8333·0,05 = 0,2083
        var duelo = Motor.Actualizar(Motor.Iniciar(Duelo), acierto: true, TimeSpan.FromSeconds(3), Rapido, T0);

        Assert.Equal(0.2083, duelo.Dominio, precision: 4);
        Assert.Equal(Motor.Iniciar(Duelo).Parametros, Motor.Recuperar(Duelo, 0.5, 1, T0).Parametros); // también al volver otro día
        Assert.Equal(8, AciertosHastaDominar(Duelo));
        Assert.Equal(5, AciertosHastaDominar(Habilidad));
    }

    [Fact]
    public void Con_aciertos_rapidos_el_dibujo_se_retira_antes_de_dominarla()
    {
        var estado = Motor.Iniciar(Habilidad);
        var recorrido = new List<(NivelApoyoVisual Apoyo, bool Dominada)>();

        for (var i = 0; i < 5; i++)
        {
            estado = Motor.Actualizar(estado, acierto: true, TimeSpan.FromSeconds(3), Rapido, T0);
            recorrido.Add((Motor.Apoyo(estado, 20), Motor.EstaDominada(estado)));
        }

        Assert.Equal(
        [
            (NivelApoyoVisual.Completo, false),
            (NivelApoyoVisual.Completo, false),
            (NivelApoyoVisual.Semitransparente, false),
            (NivelApoyoVisual.Abstracto, false),
            (NivelApoyoVisual.Abstracto, true),
        ], recorrido);
    }

    [Fact]
    public void Un_despiste_no_borra_lo_aprendido()
    {
        var tras = Responder(0.97, acierto: false, segundos: 3);

        Assert.InRange(tras, 0.65, 0.85); // vuelve el dibujo tenue, no el nivel anterior
    }

    [Theory]
    [InlineData(0.64, 20, NivelApoyoVisual.Completo)]
    [InlineData(0.65, 20, NivelApoyoVisual.Semitransparente)]
    [InlineData(0.85, 20, NivelApoyoVisual.Abstracto)]
    [InlineData(0.10, 30, NivelApoyoVisual.Abstracto)] // 30 puntos ya no caben en dos marcos de 10
    public void El_apoyo_depende_del_dominio_y_del_tamano(double dominio, int numeroMayor, NivelApoyoVisual esperado)
    {
        Assert.Equal(esperado, Motor.Apoyo(Con(dominio), numeroMayor));
    }

    [Fact]
    public void El_dominio_es_siempre_una_probabilidad_aunque_los_parametros_sean_extremos()
    {
        double[] valores = [0, 0.05, 0.5, 0.94, 1];

        foreach (var descuido in valores)
        {
            foreach (var adivinar in valores.Where(g => g + descuido < 1))
            {
                var motor = new MotorBkt(new ReglasBkt { Descuido = descuido, Adivinar = adivinar, AdivinarAlElegir = adivinar });
                foreach (var dominio in valores)
                {
                    foreach (var acierto in new[] { true, false })
                    {
                        var tras = motor.Actualizar(motor.Recuperar(Habilidad, dominio, 1, T0), acierto, TimeSpan.FromSeconds(7), Rapido, T0);
                        Assert.InRange(tras.Dominio, 0, 1);
                    }
                }
            }
        }
    }

    [Fact]
    public void Rechaza_reglas_incoherentes()
    {
        Assert.Throws<ArgumentException>(() => new MotorBkt(new ReglasBkt { UmbralAbstracto = 0.5 }));
        Assert.Throws<ArgumentException>(() => new MotorBkt(new ReglasBkt { UmbralDominada = 0.8 }));
        Assert.Throws<ArgumentException>(() => new MotorBkt(new ReglasBkt { UmbralDominada = double.NaN }));
        Assert.Throws<ArgumentException>(() => new MotorBkt(new ReglasBkt { FactorConteo = 1 }));
        Assert.Throws<ArgumentException>(() => new MotorBkt(new ReglasBkt { TopeDelNivelAnterior = 0.95 }));
        Assert.Throws<ArgumentException>(() => new MotorBkt(new ReglasBkt { Inicial = 0.5 }));
        Assert.Throws<ArgumentException>(() => new MotorBkt(new ReglasBkt { TiempoRapidoHasta20 = TimeSpan.Zero }));
    }

    private static int AciertosHastaDominar(SkillId habilidad)
    {
        var (estado, aciertos) = (Motor.Iniciar(habilidad), 0);
        for (; !Motor.EstaDominada(estado); aciertos++)
        {
            estado = Motor.Actualizar(estado, acierto: true, TimeSpan.FromSeconds(3), Rapido, T0);
        }

        return aciertos;
    }

    private static SkillMastery Con(double dominio) => Motor.Recuperar(Habilidad, dominio, 1, T0);

    private static double Responder(double dominio, bool acierto, double segundos, int numeroMayor = 20) =>
        Motor.Actualizar(Con(dominio), acierto, TimeSpan.FromSeconds(segundos), Motor.Reglas.TiempoRapido(TipoReto.Dobles, numeroMayor), T0).Dominio;
}
