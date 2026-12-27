using System.Globalization;
using CalculoMental.Domain.Comun;

namespace CalculoMental.Domain.Sesiones;

/// <summary>
/// Una cuenta escrita en el lugar del resultado: en <c>8 + 5 = 10 + ?</c>, el 13 se escribe 8 + 5.
/// Enseña que «=» quiere decir «lo mismo que», y no «aquí va el resultado».
/// </summary>
public sealed record OtroLado
{
    public OtroLado(int a, Operador operador, int b)
    {
        if (a is < 0 or > Problema.ValorMaximo || b is < 0 or > Problema.ValorMaximo || !Enum.IsDefined(operador))
        {
            throw new ExcepcionDeDominio("La cuenta del otro lado no es válida.");
        }

        A = a;
        Operador = operador;
        B = b;
    }

    public int A { get; }

    public Operador Operador { get; }

    public int B { get; }

    public int Valor => Operador == Operador.Suma ? A + B : A - B;

    public override string ToString() =>
        string.Create(CultureInfo.InvariantCulture, $"{A} {(Operador == Operador.Suma ? '+' : '-')} {B}");
}
