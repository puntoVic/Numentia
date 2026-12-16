using CalculoMental.Domain.Comun;
using CalculoMental.Domain.Generacion;
using CalculoMental.Domain.Generacion.Retos;
using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Domain.Tests.Generacion;

public sealed class MotorProblemasTests
{
    private static readonly MotorProblemas Motor = MotorProblemas.ConTodosLosRetos();

    [Fact]
    public void Con_la_misma_semilla_genera_el_mismo_lote()
    {
        var nivel = new NivelDificultad(3);

        var primero = Motor.GenerarLote(TipoReto.SumasHasta20, nivel, 10, new Random(42));
        var segundo = Motor.GenerarLote(TipoReto.SumasHasta20, nivel, 10, new Random(42));

        Assert.Equal(primero, segundo);
    }

    [Theory]
    [MemberData(nameof(GeneradoresTests.TodosLosRetosYNiveles), MemberType = typeof(GeneradoresTests))]
    public void Nunca_repite_un_problema_dos_veces_seguidas(TipoReto reto, int valorNivel)
    {
        var azar = new Random(7);

        for (var lote = 0; lote < 50; lote++)
        {
            var problemas = Motor.GenerarLote(reto, new NivelDificultad(valorNivel), MotorProblemas.MaximoPorLote, azar);

            Assert.Equal(MotorProblemas.MaximoPorLote, problemas.Count);
            for (var i = 1; i < problemas.Count; i++)
            {
                Assert.NotEqual(problemas[i - 1], problemas[i]);
            }
        }
    }

    [Fact]
    public void No_repite_dentro_del_lote_si_hay_problemas_suficientes()
    {
        var problemas = Motor.GenerarLote(TipoReto.SumasHasta10, new NivelDificultad(3), MotorProblemas.MaximoPorLote, new Random(1));

        Assert.Equal(problemas.Count, problemas.Distinct().Count());
    }

    [Fact]
    public void No_repite_lo_que_el_nino_acaba_de_ver()
    {
        // Nivel con muchos problemas posibles; en los niveles pequeños repetir es inevitable.
        var nivel = new NivelDificultad(5);
        var azar = new Random(3);
        var vistos = Motor.GenerarLote(TipoReto.SumasHasta20, nivel, 10, azar).Select(p => p.Huella).ToList();

        for (var i = 0; i < 50; i++)
        {
            var lote = Motor.GenerarLote(TipoReto.SumasHasta20, nivel, 4, azar, vistos);

            Assert.DoesNotContain(lote, p => vistos.Contains(p.Huella));
        }
    }

    [Fact]
    public void Aunque_haya_pocos_problemas_no_empieza_con_el_ultimo_visto()
    {
        var azar = new Random(5);
        var vistos = Motor.GenerarLote(TipoReto.Dobles, NivelDificultad.Inicial, MotorProblemas.MaximoPorLote, azar)
            .Select(p => p.Huella)
            .ToList();

        for (var i = 0; i < 50; i++)
        {
            var lote = Motor.GenerarLote(TipoReto.Dobles, NivelDificultad.Inicial, 1, azar, vistos);

            Assert.NotEqual(vistos[^1], lote[0].Huella);
        }
    }

    [Theory]
    [InlineData(0)]
    [InlineData(MotorProblemas.MaximoPorLote + 1)]
    public void Rechaza_lotes_vacios_o_demasiado_grandes(int cantidad)
    {
        Assert.Throws<ExcepcionDeDominio>(() =>
            Motor.GenerarLote(TipoReto.Dobles, NivelDificultad.Inicial, cantidad, new Random(1)));
    }

    [Fact]
    public void Exige_un_generador_para_cada_reto()
    {
        var error = Assert.Throws<InvalidOperationException>(() => new MotorProblemas([new DoblesGenerador()]));

        Assert.Contains(nameof(TipoReto.AmigosDel10), error.Message, StringComparison.Ordinal);
    }
}
