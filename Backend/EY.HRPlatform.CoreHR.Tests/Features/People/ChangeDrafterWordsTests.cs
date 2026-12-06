using EY.HRPlatform.CoreHR.Features.People.Changes;

namespace EY.HRPlatform.CoreHR.Tests.Features.People;

/// <summary>The drafter without AI (B-224): the cases the scored sentence set found it missing.</summary>
public sealed class ChangeDrafterWordsTests
{
    private static readonly DateOnly Today = new(2026, 10, 31);

    [Theory]
    [InlineData("Aicha is retiring at the end of the year")]
    [InlineData("Aicha's contract ends on 31 December")]
    [InlineData("Fin de contrat le 31 decembre")]
    [InlineData("She's resigning, her last day is 30 November")]
    public void A_retirement_a_contract_that_ends_or_a_last_day_reads_as_leaving(string sentence)
        => Assert.True(ChangeDrafter.ReadsAsLeaving(ChangeDrafter.Fold(sentence)));

    [Theory]
    [InlineData("Promote Aicha to Senior Consultant from 1 January")]
    [InlineData("Aicha moves to Engineering A Core")]
    public void A_job_or_unit_change_does_not_read_as_leaving(string sentence)
        => Assert.False(ChangeDrafter.ReadsAsLeaving(ChangeDrafter.Fold(sentence)));

    [Fact]
    public void The_end_of_the_year_is_its_last_day()
        => Assert.Equal(new DateOnly(2026, 12, 31), ChangeDrafter.ReadDate(ChangeDrafter.Fold("Aicha is retiring at the end of the year"), Today));

    [Fact]
    public void A_seniority_before_a_known_title_names_a_job_the_company_lacks()
    {
        Assert.Equal("Senior QA Automation Engineer",
            ChangeDrafter.SeniorOf("promote Aicha to senior QA Automation Engineer on 1 December", "QA Automation Engineer"));
        Assert.Null(ChangeDrafter.SeniorOf("Aicha becomes QA Automation Engineer", "QA Automation Engineer"));
        Assert.Null(ChangeDrafter.SeniorOf("Aicha becomes Senior Consultant", "Senior Consultant"));
    }

    [Fact]
    public void A_missing_title_is_never_one_the_company_already_has()
    {
        var jobs = new[] { "QA Automation Engineer", "Senior Consultant" };
        Assert.Equal("Senior QA Automation Engineer", ChangeDrafter.MissingTitle("  Senior QA  Automation Engineer ", jobs));
        Assert.Null(ChangeDrafter.MissingTitle("qa automation engineer", jobs));
        Assert.Null(ChangeDrafter.MissingTitle("", jobs));
    }

    [Fact]
    public void Loose_words_find_the_job_that_shares_the_most_of_them()
    {
        var senior = Guid.NewGuid();
        var jobs = new[] { (Guid.NewGuid(), "Software Engineer"), (senior, "Senior Software Engineer"), (Guid.NewGuid(), "Engineering Manager") };
        Assert.Equal(senior, ChangeDrafter.ByWords(jobs, ChangeDrafter.Fold("make aicha a senior engineer in december")));
        Assert.Null(ChangeDrafter.ByWords(jobs, ChangeDrafter.Fold("aicha moves to the engineer pool")));
    }

    [Fact]
    public void A_word_sharing_the_stem_of_a_name_finds_it()
    {
        var remote = Guid.NewGuid();
        var places = new[] { (Guid.NewGuid(), "Tunis"), (remote, "Remote - Tunisia") };
        Assert.Equal(remote, ChangeDrafter.ByStem(places, ChangeDrafter.Fold("Aicha will work remotely from 1 December")));
        Assert.Null(ChangeDrafter.ByStem(places, ChangeDrafter.Fold("Promote Aicha")));
    }

    [Theory]
    [InlineData("Yasmine joins Thomas Lefèvre's team from 1 January", "thomas")]
    [InlineData("she moves under Thomas from january", "thomas")]
    [InlineData("Yasmine reports to Sonia from 1/2/2027", "sonia")]
    [InlineData("she joins Ben Hadj's team", "sonia")]
    public void A_manager_is_read_by_full_name_first_name_or_surname(string sentence, string expected)
    {
        var thomas = Guid.NewGuid();
        var sonia = Guid.NewGuid();
        var managers = new[] { (thomas, "Thomas Lefèvre"), (sonia, "Sonia Ben Hadj"), (Guid.NewGuid(), "Karim Belhadj") };
        Assert.Equal(expected == "thomas" ? thomas : sonia, ChangeDrafter.ManagerNamed(managers, ChangeDrafter.Fold(sentence)));
    }

    [Fact]
    public void A_first_name_two_managers_share_names_nobody()
    {
        var managers = new[] { (Guid.NewGuid(), "Sami Gharbi"), (Guid.NewGuid(), "Sami Trabelsi") };
        Assert.Null(ChangeDrafter.ManagerNamed(managers, ChangeDrafter.Fold("moves to Sami's team")));
    }
}
