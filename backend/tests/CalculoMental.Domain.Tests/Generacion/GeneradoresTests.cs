using CalculoMental.Domain.Generacion;
using CalculoMental.Domain.Generacion.Retos;
using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Domain.Tests.Generacion;

/// <summary>
/// Pruebas por propiedades: para cada reto y nivel se generan cientos de problemas
/// y se comprueba que todos cumplen las reglas pedagógicas de ese reto.
/// </summary>
public sealed class GeneradoresTests
{
    private const int Lotes = 25;

    private static readonly MotorProblemas Motor = MotorProblemas.ConTodosLosRetos();

    public static TheoryData<TipoReto, int> TodosLosRetosYNiveles()
    {
        var datos = new TheoryData<TipoReto, int>();
        foreach (var reto in Enum.GetValues<TipoReto>())
        {
            for (var nivel = NivelDificultad.Minimo; nivel <= NivelDificultad.Maximo; nivel++)
            {
                datos.Add(reto, nivel);
            }
        }

        return datos;
    }

    [Theory]
    [MemberData(nameof(TodosLosRetosYNiveles))]
    public void Cada_problema_cumple_las_reglas_de_su_reto_y_nivel(TipoReto reto, int valorNivel)
    {
        var nivel = new NivelDificultad(valorNivel);

        foreach (var problema in Generar(reto, nivel))
        {
            Assert.Equal(nivel, problema.Nivel);
            Assert.True(
                CumpleReglas(reto, problema),
                $"{reto} nivel {valorNivel}: '{problema.Enunciado}' (respuesta {problema.RespuestaCorrecta}) incumple las reglas.");
        }
    }

    [Theory]
    [MemberData(nameof(TodosLosRetosYNiveles))]
    public void Cada_nivel_ofrece_variedad(TipoReto reto, int valorNivel)
    {
        var distintos = Generar(reto, new NivelDificultad(valorNivel)).Distinct().Count();

        Assert.True(distintos >= 5, $"{reto} nivel {valorNivel} solo produce {distintos} problemas distintos.");
    }

    [Theory]
    [InlineData(TipoReto.AmigosDel10)]
    [InlineData(TipoReto.Dobles)]
    [InlineData(TipoReto.SumasHasta10)]
    [InlineData(TipoReto.SumasHasta20)]
    [InlineData(TipoReto.RestasHasta10)]
    [InlineData(TipoReto.RestasHasta20)]
    [InlineData(TipoReto.SumasHasta30)]
    [InlineData(TipoReto.SumasHasta1000)]
    [InlineData(TipoReto.RestasHasta30)]
    [InlineData(TipoReto.RestasHasta1000)]
    public void El_nivel_maximo_incluye_problemas_con_un_termino_desconocido(TipoReto reto)
    {
        var problemas = Generar(reto, new NivelDificultad(NivelDificultad.Maximo));

        Assert.Contains(problemas, p => p.Incognita != Incognita.Resultado);
    }

    [Theory]
    [InlineData(1, 5)]
    [InlineData(2, 7)]
    [InlineData(3, 17)]
    [InlineData(4, 9)]
    [InlineData(5, 10)]
    public void Puntos_relampago_usa_todos_los_dibujos_de_cada_nivel(int valorNivel, int dibujos)
    {
        var problemas = Generar(TipoReto.PuntosRelampago, new NivelDificultad(valorNivel));

        Assert.Equal(dibujos, problemas.Distinct().Count());
    }

    [Theory]
    [InlineData(1, 44)]
    [InlineData(2, 238)]
    [InlineData(3, 36)]
    [InlineData(4, 110)]
    [InlineData(5, 496)]
    public void La_balanza_usa_todas_las_cuentas_de_cada_nivel(int valorNivel, int cuentas)
    {
        var azar = new Random(valorNivel);
        var nivel = new NivelDificultad(valorNivel);
        var generador = new BalanzaGenerador();

        Assert.Equal(cuentas, Enumerable.Range(0, 20_000).Select(_ => generador.Generar(nivel, azar).Huella).Distinct().Count());
    }

    [Theory]
    [InlineData(1, 114, 1.00)] // con puntos no hay números a la vista
    [InlineData(2, 4500, 0.50)]
    [InlineData(3, 900, 0.50)]
    [InlineData(4, 850, 0.40)]
    [InlineData(5, 2500, 0.50)]
    public void En_el_duelo_no_se_acierta_sin_comparar(int valorNivel, int minimoDeDistintos, double maximoConElAtajo)
    {
        const int Cuantos = 20_000;
        var azar = new Random(valorNivel);
        var nivel = new NivelDificultad(valorNivel);
        var generador = new DueloGenerador();
        var duelos = Enumerable.Range(0, Cuantos).Select(_ => generador.Generar(nivel, azar)).ToList();

        double Parte(Func<Problema, bool> cuales) => (double)duelos.Count(cuales) / Cuantos;

        Assert.True(duelos.Select(d => d.Huella).Distinct().Count() >= minimoDeDistintos);
        Assert.InRange(Parte(TocandoElNumeroMayorSeAcierta), 0, maximoConElAtajo);

        // Tocar siempre el mismo lado tampoco sirve, y un empate no es una rareza ni lo normal.
        var empates = valorNivel < 3 ? 0 : 0.20;
        Assert.InRange(Parte(d => d.RespuestaCorrecta == 0), empates * 0.9, empates * 1.1);
        Assert.InRange(Parte(d => d.RespuestaCorrecta == 1) - Parte(d => d.RespuestaCorrecta == 2), -0.03, 0.03);
    }

    /// <summary>El atajo de quien no compara: con dos cifras, la mayor de las cuatro; con cuentas, el número mayor.</summary>
    private static bool TocandoElNumeroMayorSeAcierta(Problema p)
    {
        static int Mayor(int nivel, int a, int b) => nivel == 2 ? Math.Max(a / 10, a % 10) : Math.Max(a, b);

        var (uno, otro) = (Mayor(p.Nivel.Valor, p.A, p.B), Mayor(p.Nivel.Valor, p.OtroLado!.A, p.OtroLado.B));
        return uno != otro && p.RespuestaCorrecta == (uno > otro ? 1 : 2);
    }

    [Theory]
    [InlineData(1, 32)]
    [InlineData(2, 33)]
    [InlineData(3, 45)]
    [InlineData(4, 99)]
    [InlineData(5, 185)]
    public void La_maquina_usa_todos_los_ejercicios_de_cada_nivel(int valorNivel, int ejercicios)
    {
        var azar = new Random(valorNivel);
        var nivel = new NivelDificultad(valorNivel);
        var generador = new MaquinaGenerador();

        Assert.Equal(ejercicios, Enumerable.Range(0, 20_000).Select(_ => generador.Generar(nivel, azar).Huella).Distinct().Count());
    }

    [Theory]
    [InlineData(1)]
    [InlineData(2)]
    [InlineData(3)]
    [InlineData(4)]
    [InlineData(5)]
    public void En_la_maquina_no_se_encadenan_aciertos_sumando_siempre(int valorNivel)
    {
        var azar = new Random(valorNivel);
        var nivel = new NivelDificultad(valorNivel);

        for (var partida = 0; partida < 500; partida++)
        {
            // Como lo pide la app: en lotes, cada uno con lo que ya ha salido.
            var salieron = new List<Problema>();
            foreach (var cantidad in new[] { 4, 4, 2 })
            {
                salieron.AddRange(Motor.GenerarLote(TipoReto.Maquina, nivel, cantidad, azar, [.. salieron.Select(p => p.Huella)]));
            }

            var suben = salieron.Select(p => p.RespuestaCorrecta > (p.Incognita == Incognita.Resultado ? p.A : p.Resultado)).ToList();
            Assert.All(Enumerable.Range(0, 6), i => Assert.InRange(suben.Skip(i).Take(5).Count(sube => sube), 2, 3));
            Assert.All(Enumerable.Range(0, 8), i => Assert.InRange(suben.Skip(i).Take(3).Count(sube => sube), 1, 2));
        }
    }

    [Fact]
    public void Uno_de_cada_cuatro_ejercicios_del_ultimo_nivel_de_la_maquina_es_el_doble()
    {
        var problemas = Generar(TipoReto.Maquina, new NivelDificultad(NivelDificultad.Maximo));

        Assert.InRange((double)problemas.Count(p => p.A == p.B) / problemas.Count, 0.18, 0.30);
    }

    [Theory]
    [InlineData("Sumas")]
    [InlineData("Restas")]
    public void Sumas_y_restas_ofrecen_los_mismos_rangos(string operacion)
    {
        var rangos = Enum.GetNames<TipoReto>()
            .Where(nombre => nombre.StartsWith(operacion, StringComparison.Ordinal))
            .Select(nombre => Rango(Enum.Parse<TipoReto>(nombre)));

        Assert.Equal([10, 20, 30, 40, 50, 70, 100, 200, 500, 1000], rangos);
    }

    [Fact]
    public void Hasta_1000_usa_numeros_de_tres_cifras_en_los_niveles_altos()
    {
        var problemas = Generar(TipoReto.SumasHasta1000, new NivelDificultad(NivelDificultad.Maximo));

        Assert.All(problemas, p => Assert.True(p.A > 100 && p.B > 100, p.Enunciado));
    }

    private static int Rango(TipoReto reto) =>
        int.Parse(reto.ToString().Split("Hasta")[1], System.Globalization.CultureInfo.InvariantCulture);

    private static List<Problema> Generar(TipoReto reto, NivelDificultad nivel)
    {
        var azar = new Random(((int)reto * 100) + nivel.Valor);
        return Enumerable.Range(0, Lotes)
            .SelectMany(_ => Motor.GenerarLote(reto, nivel, MotorProblemas.MaximoPorLote, azar))
            .ToList();
    }

    private static bool CumpleReglas(TipoReto reto, Problema p)
    {
        var n = p.Nivel.Valor;
        var esSuma = p.Operador == Operador.Suma;

        return reto switch
        {
            TipoReto.AmigosDel10 => esSuma
                ? p.Resultado == 10 && p.A >= 1 && p.B >= 1
                : p.A == 10 && p.B is >= 1 and <= 9,

            TipoReto.Dobles => esSuma && p.A >= 1 && p.B >= 1
                && Math.Abs(p.A - p.B) <= 1
                && (n > 1 || p.A <= 5)                          // nivel 1: dobles hasta 5
                && (n > 2 || p.A == p.B)                        // niveles 1-2: dobles exactos
                && (n is not (3 or 4) || Math.Abs(p.A - p.B) == 1), // niveles 3-4: casi dobles

            TipoReto.SumasHasta10 => esSuma && p.A >= 1 && p.B >= 1 && p.Resultado <= 10,

            TipoReto.SumasHasta20 => esSuma && p.Resultado is >= 11 and <= 19
                && (n == 1 || (p.A <= 9 && p.B <= 9)),          // desde el nivel 2 siempre cruza la decena

            TipoReto.RestasHasta10 => !esSuma && p.A <= 10 && p.B >= 1 && p.Resultado >= 1,

            TipoReto.RestasHasta20 => !esSuma && p.A is >= 11 and <= 19
                && (n <= 2 ? p.Resultado >= 10 : p.Resultado < 10), // desde el nivel 3 cruza la decena

            TipoReto.PuntosRelampago => esSuma && n switch
            {
                1 => p.A is >= 1 and <= 5 && p.B == 0,
                2 => p.Resultado is >= 4 and <= 10 && p.A == Math.Min(p.Resultado, 5), // primero, la fila de arriba
                3 => p.A is >= 1 and <= 4 && p.B is >= 1 and <= 5 && p.Resultado >= 4, // un grupo en cada fila
                4 => p.A is >= 1 and <= 9 && p.Resultado == 10 && p.Incognita == Incognita.SegundoTermino,
                _ => p.A == 10 && p.B is >= 1 and <= 10,
            }
            && (n == 4 || p.Incognita == Incognita.Resultado),

            TipoReto.Balanza => CumpleReglasDeBalanza(p),

            TipoReto.Duelo => CumpleReglasDeDuelo(p),

            TipoReto.Maquina => CumpleReglasDeMaquina(p),

            _ => CumpleReglasDeRango(reto, p),
        };
    }

    private static bool CumpleReglasDeBalanza(Problema p)
    {
        if (p.Operador != Operador.Suma || p.A is < 1 or > 10 || p.B is < 1 or > 10)
        {
            return false;
        }

        if (p.OtroLado is not { } otro)
        {
            return p.Nivel.Valor == 1 && p.Resultado is >= 3 and <= 10 && p.Incognita == Incognita.SegundoTermino;
        }

        var visible = p.Incognita == Incognita.PrimerTermino ? p.B : p.A;
        return otro.Operador == Operador.Suma && otro.A is >= 1 and <= 10 && otro.B is >= 1 and <= 10
            && otro.A + otro.B == p.A + p.B
            && p.Nivel.Valor switch
            {
                2 => p.Resultado is >= 4 and <= 10 && p.A != otro.A && p.Incognita == Incognita.SegundoTermino,
                3 => p.Resultado is >= 11 and <= 18 && p.A == 10 && p.Incognita == Incognita.SegundoTermino,
                4 => p.Resultado >= 11 && Math.Abs(p.A - otro.A) == 1 && p.A != otro.B && visible is >= 2 and <= 9, // uno más, uno menos
                5 => p.Resultado is >= 11 and <= 20 && visible != otro.A && visible != otro.B,           // nunca se copia
                _ => false,
            };
    }

    private static bool CumpleReglasDeMaquina(Problema p)
    {
        var (menor, mayor) = (Math.Min(p.A, p.Resultado), Math.Max(p.A, p.Resultado));
        var hasta10 = menor >= 1 && mayor <= 10;
        var hasta20 = menor >= 1 && mayor is > 10 and <= 20;
        var preguntaQueSale = p.Incognita == Incognita.Resultado;

        if (p.A == p.B)
        {
            return p.Nivel.Valor == 5 && p.Operador == Operador.Suma && preguntaQueSale && p.A is >= 1 and <= 10;
        }

        return p.OtroLado is null && p.Nivel.Valor switch
        {
            1 => hasta10 && preguntaQueSale && p.B is 1 or 2,
            2 => hasta10 && preguntaQueSale && p.B is >= 3 and <= 5,
            3 => hasta10 && p.Incognita == Incognita.PrimerTermino && p.B is >= 1 and <= 3,
            4 => hasta20 && preguntaQueSale && p.B is (>= 2 and <= 5) or 10,
            _ => hasta20 && (preguntaQueSale ? p.B is >= 6 and <= 9 : p.Incognita == Incognita.PrimerTermino && p.B is (>= 2 and <= 5) or 10),
        };
    }

    private static bool CumpleReglasDeDuelo(Problema p)
    {
        if (p.Incognita != Incognita.Signo || p.OtroLado is not { } otro)
        {
            return false;
        }

        var (menor, mayor) = (Math.Min(p.Resultado, otro.Valor), Math.Max(p.Resultado, otro.Valor));
        var numeros = (p.B == 0 ? 1 : 0) + (otro.B == 0 ? 1 : 0);
        var restas = (p.Operador == Operador.Resta ? 1 : 0) + (otro.Operador == Operador.Resta ? 1 : 0);
        return p.Nivel.Valor switch
        {
            1 => numeros == 2 && menor >= 5 && mayor <= 20 && menor <= 0.75 * mayor,         // se ve sin contar
            2 => numeros == 2 && menor >= 11 && mayor <= 99 && menor < mayor,
            3 => numeros == 1 && restas == 0 && menor >= 4 && mayor <= 20 && mayor - menor <= 4,
            4 => numeros == 0 && restas == 0 && menor > 10 && mayor <= 18 && mayor - menor <= 4,
            _ => numeros == 0 && restas >= 1 && menor >= 3 && mayor <= 13 && mayor - menor <= 3
                && (p.A, p.Operador, p.B) != (otro.A, otro.Operador, otro.B),
        };
    }

    /// <summary>Rangos de 30 a 1000. «Llevar» se comprueba sumando las cifras, sin repetir la fórmula del generador.</summary>
    private static bool CumpleReglasDeRango(TipoReto reto, Problema p)
    {
        var hasta = Rango(reto);
        var esSuma = reto.ToString().StartsWith("Sumas", StringComparison.Ordinal);
        var (total, uno, otro) = esSuma ? (p.Resultado, p.A, p.B) : (p.A, p.Resultado, p.B);
        var decenas = hasta >= (p.Nivel.Valor == 3 ? 500 : 200); // en los tres primeros niveles, de diez en diez
        var (x, y) = decenas ? (uno / 10, otro / 10) : (uno, otro);
        var llevaUnidades = (uno % 10) + (otro % 10) >= 10;

        return p.Operador == (esSuma ? Operador.Suma : Operador.Resta)
            && total <= hasta && total * 2 >= hasta && uno >= 1 && otro >= 1
            && p.Nivel.Valor switch
            {
                1 => y <= 9 && (x % 10) + y <= 9 && (!decenas || total % 10 == 0),
                2 => y <= 9 && (x % 10) + y >= 10 && (!decenas || total % 10 == 0),
                3 => y % 10 == 0 && (!decenas || total % 10 == 0),
                4 => uno > 10 && otro > 10 && !llevaUnidades && (uno / 10 % 10) + (otro / 10 % 10) <= 9,
                _ => llevaUnidades,
            };
    }
}
