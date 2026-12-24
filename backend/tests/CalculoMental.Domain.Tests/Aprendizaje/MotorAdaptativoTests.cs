using CalculoMental.Domain.Aprendizaje;
using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Domain.Tests.Aprendizaje;

public sealed class MotorAdaptativoTests
{
    private const TipoReto Reto = TipoReto.SumasHasta20;
    private static readonly DateTimeOffset T0 = new(2026, 12, 22, 17, 0, 0, TimeSpan.Zero);
    private static readonly MotorBkt Bkt = new(new ReglasBkt());
    private static readonly MotorAdaptativo Motor = new(Bkt);

    [Fact]
    public void Quien_nunca_ha_jugado_empieza_en_el_primer_nivel_con_todo_el_dibujo()
    {
        var plan = Planificar(nivel: null, []);

        Assert.Equal((1, NivelApoyoVisual.Completo), (plan.Nivel.Valor, plan.Apoyo));
        Assert.Empty(plan.Actualizadas);
    }

    [Fact]
    public void Conserva_el_nivel_que_ya_tenia_aunque_todavia_no_haya_dominio_guardado()
    {
        Assert.Equal(4, Planificar(nivel: 4, []).Nivel.Valor);
    }

    [Fact]
    public void Sube_con_cinco_aciertos_rapidos_y_no_con_cuatro()
    {
        Assert.Equal(2, Planificar(2, Respuestas(2, true, true, true, true)).Nivel.Valor);
        Assert.Equal(3, Planificar(2, Respuestas(2, true, true, true, true, true)).Nivel.Valor);
    }

    [Fact]
    public void Baja_con_dos_fallos_al_empezar_y_no_con_uno()
    {
        Assert.Equal(3, Planificar(3, Respuestas(3, false)).Nivel.Valor);
        Assert.Equal(2, Planificar(3, Respuestas(3, false, false)).Nivel.Valor);
        Assert.Equal(1, Planificar(1, Respuestas(1, false, false, false)).Nivel.Valor);
    }

    [Fact]
    public void Al_bajar_recupera_el_dibujo_y_tiene_que_volver_a_demostrar_el_nivel_anterior()
    {
        SkillMastery[] guardadas = [Guardada(2, 0.97)];

        var baja = Planificar(3, Respuestas(3, false, false), guardadas);
        SkillMastery[] despues = [.. guardadas, .. baja.Actualizadas];

        Assert.Equal((2, NivelApoyoVisual.Completo), (baja.Nivel.Valor, baja.Apoyo));
        Assert.Equal(2, baja.Actualizadas.Count); // la tablet guarda también el tope del nivel 2
        Assert.Equal(2, Planificar(2, Respuestas(2, true, true), despues).Nivel.Valor);
        Assert.Equal(3, Planificar(2, Respuestas(2, true, true, true), despues).Nivel.Valor);
    }

    [Fact]
    public void Tras_bajar_una_sola_equivocacion_no_le_hace_bajar_otra_vez()
    {
        SkillMastery[] guardadas = [Guardada(2, 0.97)];
        var baja = Planificar(3, Respuestas(3, false, false), guardadas);

        Assert.Equal(2, Planificar(2, Respuestas(2, false), [.. guardadas, .. baja.Actualizadas]).Nivel.Valor);
    }

    [Fact]
    public void Un_fallo_suelto_no_rebaja_el_nivel_anterior()
    {
        SkillMastery[] guardadas = [Guardada(2, 0.97), Guardada(3, 0.60)];

        var plan = Planificar(3, Respuestas(3, false), guardadas);

        Assert.Equal(3, plan.Nivel.Valor);
        Assert.Equal(CatalogoHabilidades.De(Reto, new NivelDificultad(3)), Assert.Single(plan.Actualizadas).SkillId);
    }

    [Fact]
    public void Se_salta_lo_que_ya_demostro_en_otro_rango()
    {
        // Dominó los dos primeros pasos en «hasta 50»: en «hasta 100» empieza por el tercero.
        SkillMastery[] guardadas =
        [
            Guardada(1, 0.97, TipoReto.SumasHasta50),
            Guardada(2, 0.96, TipoReto.SumasHasta50),
        ];

        var plan = Motor.Planificar(TipoReto.SumasHasta100, 100, nivel: null, [], guardadas, T0);

        Assert.Equal(3, plan.Nivel.Valor);
    }

    [Fact]
    public void Las_respuestas_del_nivel_anterior_cuentan_para_su_habilidad_y_no_mueven_el_actual()
    {
        var plan = Planificar(3, Respuestas(2, false, false));

        Assert.Equal(3, plan.Nivel.Valor);
        Assert.Equal(CatalogoHabilidades.De(Reto, new NivelDificultad(2)), Assert.Single(plan.Actualizadas).SkillId);
        Assert.Equal(2, plan.Actualizadas[0].Respuestas);
    }

    [Fact]
    public void Una_respuesta_que_espero_en_la_tablet_conserva_su_fecha()
    {
        DateTimeOffset? Practicada(TimeSpan haceCuanto, params SkillMastery[] guardadas) =>
            Assert.Single(Planificar(2, [Respuestas(2, true)[0] with { Cuando = T0 - haceCuanto }], guardadas).Actualizadas).PracticadaEn;

        Assert.Equal(T0.AddDays(-3), Practicada(TimeSpan.FromDays(3)));
        Assert.Equal(T0, Practicada(TimeSpan.FromDays(-3))); // el reloj de la tablet va adelantado
        Assert.Equal(T0, Practicada(TimeSpan.FromDays(3), Guardada(2, 0.5))); // después hubo otra más reciente, ya contada
        Assert.Equal(T0, Assert.Single(Planificar(2, Respuestas(2, true)).Actualizadas).PracticadaEn);
    }

    // ── Niños simulados: 20 partidas de 10, con la misma cola que la app (lotes de 4, pedidos cuando quedan 2) ──

    [Fact]
    public void Quien_ya_sabe_llega_al_ultimo_nivel()
    {
        Assert.All(Semillas, s => Assert.Equal(5, Simular(s, nivel => (0.95, 3)).Final));
    }

    [Fact]
    public void Quien_cuenta_con_los_dedos_no_avanza_aunque_acierte()
    {
        Assert.All(Semillas, s => Assert.Equal(1, Simular(s, nivel => (0.95, 12)).Maximo));
    }

    [Fact]
    public void Quien_domina_hasta_el_nivel_2_se_queda_alrededor_del_3()
    {
        var medias = Semillas.Select(s => Simular(s, nivel => nivel <= 2 ? (0.95, 3) : (0.3, 6)).Media).ToList();

        Assert.All(medias, m => Assert.InRange(m, 1.8, 3.2));
    }

    [Fact]
    public void Quien_no_puede_con_un_nivel_no_rebota_ni_se_harta_de_fallar()
    {
        // Sin el tope del nivel anterior, este niño falla casi 4 de cada 10 y cambia de nivel cada 4 ejercicios.
        var simulados = Semillas.Select(s => Simular(s, nivel => nivel <= 2 ? (0.95, 3) : (0.3, 6))).ToList();

        Assert.InRange(simulados.Average(s => s.Fallos), 0, 0.30);
        Assert.InRange(simulados.Average(s => s.Cambios), 0, 40); // en 200 ejercicios
    }

    private static IEnumerable<int> Semillas => Enumerable.Range(1, 30);

    private static (int Final, int Maximo, double Media, double Fallos, int Cambios) Simular(int semilla, Func<int, (double Acierta, double Segundos)> nino)
    {
        var azar = new Random(semilla);
        var dominio = new Dictionary<SkillId, SkillMastery>();
        var niveles = new List<int> { 1 };
        var sinContar = new List<RespuestaNueva>();
        var fallos = 0;

        for (var partida = 0; partida < 20; partida++)
        {
            var cola = new Queue<int>();
            for (var hechos = 0; hechos < 10; hechos++)
            {
                var faltan = 10 - hechos - cola.Count;
                if (faltan > 0 && cola.Count <= 2)
                {
                    var plan = Planificar(niveles[^1], sinContar, [.. dominio.Values]);
                    foreach (var habilidad in plan.Actualizadas)
                    {
                        dominio[habilidad.SkillId] = habilidad;
                    }

                    sinContar.Clear();
                    niveles.Add(plan.Nivel.Valor);
                    foreach (var _ in Enumerable.Range(0, Math.Min(4, faltan)))
                    {
                        cola.Enqueue(plan.Nivel.Valor);
                    }
                }

                var nivel = cola.Dequeue();
                var (acierta, segundos) = nino(nivel);
                var acierto = azar.NextDouble() < acierta;
                sinContar.Add(new RespuestaNueva(new NivelDificultad(nivel), acierto, TimeSpan.FromSeconds(segundos)));
                fallos += acierto ? 0 : 1;
            }
        }

        var cambios = niveles.Zip(niveles.Skip(1)).Count(par => par.First != par.Second);
        return (niveles.TakeLast(10).Max(), niveles.Max(), niveles.Average(), fallos / 200.0, cambios);
    }

    private static PlanPractica Planificar(int? nivel, IReadOnlyList<RespuestaNueva> nuevas, SkillMastery[]? guardadas = null) =>
        Motor.Planificar(Reto, 20, nivel is { } n ? new NivelDificultad(n) : null, nuevas, guardadas ?? [], T0);

    private static List<RespuestaNueva> Respuestas(int nivel, params bool[] aciertos) =>
        [.. aciertos.Select(a => new RespuestaNueva(new NivelDificultad(nivel), a, TimeSpan.FromSeconds(3)))];

    private static SkillMastery Guardada(int nivel, double dominio, TipoReto reto = Reto) =>
        Bkt.Recuperar(CatalogoHabilidades.De(reto, new NivelDificultad(nivel)), dominio, 8, T0);
}
