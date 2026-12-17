using CalculoMental.Domain.Comun;

namespace CalculoMental.Domain.Generacion.Fugaces;

/// <summary>
/// Una ronda de «Números fugaces»: números de una cifra que aparecen uno tras otro y se desvanecen.
/// El niño debe teclear su suma antes de que desaparezca el último.
/// Nunca hay dos números iguales seguidos: en pantalla no se notaría que ha salido uno nuevo.
/// </summary>
public sealed record SerieFugaz
{
    public const int MinimoNumeros = 2;
    public const int MaximoNumeros = 10;
    public const int CifraMinima = 1;
    public const int CifraMaxima = 9;

    private readonly int[] _numeros;

    public SerieFugaz(IEnumerable<int> numeros)
    {
        ArgumentNullException.ThrowIfNull(numeros);
        _numeros = [.. numeros];

        if (_numeros.Length is < MinimoNumeros or > MaximoNumeros)
        {
            throw new ExcepcionDeDominio($"Una serie tiene entre {MinimoNumeros} y {MaximoNumeros} números.");
        }

        if (_numeros.Any(n => n is < CifraMinima or > CifraMaxima))
        {
            throw new ExcepcionDeDominio($"Los números de una serie van del {CifraMinima} al {CifraMaxima}.");
        }

        for (var i = 1; i < _numeros.Length; i++)
        {
            if (_numeros[i] == _numeros[i - 1])
            {
                throw new ExcepcionDeDominio("Una serie no repite el mismo número dos veces seguidas.");
            }
        }
    }

    public IReadOnlyList<int> Numeros => _numeros;

    public int Suma => _numeros.Sum();

    // Igualdad por valor: la de un record compararía la referencia del array.
    public bool Equals(SerieFugaz? other) => other is not null && _numeros.AsSpan().SequenceEqual(other._numeros);

    public override int GetHashCode()
    {
        var hash = new HashCode();
        foreach (var numero in _numeros)
        {
            hash.Add(numero);
        }

        return hash.ToHashCode();
    }

    public override string ToString() => $"{string.Join(" + ", _numeros)} = {Suma}";
}
